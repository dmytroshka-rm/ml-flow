import json, time, importlib, warnings as _warnings, inspect, traceback
from math import comb
import numpy as np
from sklearn.pipeline import Pipeline
from sklearn.model_selection import (
    train_test_split,
    KFold,
    StratifiedKFold,
    cross_validate,
    learning_curve,
)
from sklearn.preprocessing import (
    PolynomialFeatures,
    StandardScaler,
    MinMaxScaler,
    RobustScaler,
)
from sklearn import metrics as M
from sklearn.manifold import trustworthiness

ALLOWED_MODULES = ("sklearn.",)
MAX_POLY_FEATURES = 1000
GRID = 100  # роздільність сітки decision-boundary/proba-surface
CURVE_POINTS = 300  # роздільність regressionCurve
TREE_MAX_DEPTH = 8  # глибше — вузол truncated, дітей не серіалізуємо

global _result_arrays
_result_arrays = {}

# CSV-датасети (Ф5): зареєстровані один раз із main-thread (REGISTER_CSV), ключ = token.
__datasets__ = {}


def register_csv(token, x, y, n_rows, n_features, feature_names, y_int):
    X = np.asarray(x.to_py(), dtype=np.float64).reshape(int(n_rows), int(n_features))
    Y = np.asarray(y.to_py(), dtype=(np.int32 if y_int else np.float64))
    __datasets__[token] = (X, Y, list(feature_names))


def unregister_csv(token):
    __datasets__.pop(token, None)

_SCALERS = {
    "standard": StandardScaler,
    "minmax": MinMaxScaler,
    "robust": RobustScaler,
}


def py_float(x):
    return float(x) if x is not None else None


def resolve_class(path: str):
    if not any(path.startswith(m) for m in ALLOWED_MODULES):
        raise ValueError(f"Заборонений клас: {path}")
    module_path, class_name = path.rsplit(".", 1)
    return getattr(importlib.import_module(module_path), class_name)


def build_dataset(ds_spec: dict):
    """
    Розгалуження ЛИШЕ за kind / fn (генератор даних), не за ML-моделлю.
    Повертає (X, y, feature_names).
    """
    kind = ds_spec["kind"]
    random_state = ds_spec.get("randomState", 42)

    if kind == "generator":
        fn_name = ds_spec["fn"]
        gp = dict(ds_spec.get("genParams", {}))

        # Власний генератор sine-wave (гілка за fn, не за algo).
        if fn_name == "__sine_wave__":
            rng = np.random.RandomState(random_state)
            n = int(gp.get("n_samples", 200))
            noise = float(gp.get("noise", 0.2))
            X = rng.uniform(-2.5, 2.5, size=(n, 1))
            y = np.sin(3 * X[:, 0]) + rng.normal(0.0, noise, size=n)
            return np.asarray(X, dtype=np.float64), y, ["x"]

        # Анізотропні згустки: make_blobs + лінійне спотворення (гілка за fn). Ф3.
        if fn_name == "__aniso_blobs__":
            make_blobs = getattr(importlib.import_module("sklearn.datasets"), "make_blobs")
            n = int(gp.get("n_samples", 300))
            centers = int(gp.get("centers", 3))
            std = float(gp.get("cluster_std", 0.6))
            Xb, yb = make_blobs(
                n_samples=n, centers=centers, cluster_std=std, random_state=random_state
            )
            transform = np.array([[0.6, -0.63], [-0.41, 0.85]])
            X = Xb @ transform
            return np.asarray(X, dtype=np.float64), yb, ["x0", "x1"]

        # Згустки з різною дисперсією на кластер (гілка за fn). Ф3.
        if fn_name == "__varied_blobs__":
            make_blobs = getattr(importlib.import_module("sklearn.datasets"), "make_blobs")
            n = int(gp.get("n_samples", 300))
            centers = int(gp.get("centers", 3))
            base = float(gp.get("base_std", 0.8))
            pattern = np.array([1.0, 2.5, 0.5, 1.7, 0.8])
            stds = (base * pattern[:centers]).tolist()
            Xb, yb = make_blobs(
                n_samples=n, centers=centers, cluster_std=stds, random_state=random_state
            )
            return np.asarray(Xb, dtype=np.float64), yb, ["x0", "x1"]

        fn = getattr(importlib.import_module("sklearn.datasets"), fn_name)
        if "random_state" in inspect.signature(fn).parameters:
            gp["random_state"] = random_state

        # Динамічні guard-и генератора (контрольований ValueError замість краху sklearn).
        if fn_name == "make_classification":
            ni = int(gp.get("n_informative", 2))
            nf = int(gp.get("n_features", 2))
            nc = int(gp.get("n_classes", 2))
            if ni > nf:
                raise ValueError(
                    f"Інформативних ознак ({ni}) не може бути більше за всі ознаки ({nf})."
                )
            if nc > 2 ** ni:
                raise ValueError(
                    f"Класів ({nc}) забагато для {ni} інформативних ознак "
                    f"(максимум 2^{ni} = {2 ** ni})."
                )
        if fn_name == "make_regression":
            ni = int(gp.get("n_informative", 1))
            nf = int(gp.get("n_features", 1))
            if ni > nf:
                raise ValueError(
                    f"Інформативних ознак ({ni}) більше за всі ознаки ({nf})."
                )

        result = fn(**gp)
        X, y = result[0], result[1]
        feature_names = [f"x{i}" for i in range(X.shape[1])]

    elif kind == "builtin":
        loader = getattr(importlib.import_module("sklearn.datasets"), ds_spec["loader"])
        data = loader()
        X, y = data.data, data.target
        feature_names = (
            list(data.feature_names)
            if hasattr(data, "feature_names")
            else [f"x{i}" for i in range(X.shape[1])]
        )
    elif kind == "csv":
        token = ds_spec.get("token")
        if token not in __datasets__:
            raise ValueError("CSV-датасет не зареєстровано у воркері (завантаж файл повторно).")
        X, y, feature_names = __datasets__[token]
        feature_names = list(feature_names)
    else:
        raise ValueError(f"Непідтримуваний тип датасета: {kind!r}.")

    return np.asarray(X, dtype=np.float64), y, feature_names


def build_preprocessor(pre: dict, n_input_features: int) -> list:
    steps = []
    degree = int(pre.get("polynomialDegree", 1))
    if degree > 1:
        est_out = comb(n_input_features + degree, degree) - 1
        if est_out > MAX_POLY_FEATURES:
            raise ValueError(
                f"Поліном степеня {degree} на {n_input_features} ознаках дає "
                f"~{est_out} ознак (>{MAX_POLY_FEATURES}). Зменш степінь або кількість ознак."
            )
        steps.append(("poly", PolynomialFeatures(degree, include_bias=False)))

    scaler = pre.get("scaler", "none")
    if scaler in _SCALERS:
        steps.append(("scaler", _SCALERS[scaler]()))
    elif scaler != "none":
        raise ValueError(f"Невідомий масштабувальник: {scaler!r}.")
    return steps


def clf_metrics(y_true, y_pred, proba, is_binary) -> dict:
    m = {
        "accuracy": py_float(M.accuracy_score(y_true, y_pred)),
        "precision_macro": py_float(
            M.precision_score(y_true, y_pred, average="macro", zero_division=0)
        ),
        "recall_macro": py_float(
            M.recall_score(y_true, y_pred, average="macro", zero_division=0)
        ),
        "f1_macro": py_float(M.f1_score(y_true, y_pred, average="macro", zero_division=0)),
    }
    if is_binary and proba is not None:
        m["roc_auc"] = py_float(M.roc_auc_score(y_true, proba[:, 1]))
    return m


def reg_metrics(y_true, y_pred) -> dict:
    mse = float(M.mean_squared_error(y_true, y_pred))
    return {
        "r2": py_float(M.r2_score(y_true, y_pred)),
        "rmse": py_float(mse ** 0.5),
        "mae": py_float(M.mean_absolute_error(y_true, y_pred)),
        "mse": py_float(mse),
    }


def _grid(X_2d):
    pad = 0.1
    x_min, x_max = X_2d[:, 0].min(), X_2d[:, 0].max()
    y_min, y_max = X_2d[:, 1].min(), X_2d[:, 1].max()
    xr, yr = x_max - x_min, y_max - y_min
    x_axis = np.linspace(x_min - pad * xr, x_max + pad * xr, GRID)
    y_axis = np.linspace(y_min - pad * yr, y_max + pad * yr, GRID)
    xx, yy = np.meshgrid(x_axis, y_axis)
    return x_axis, y_axis, np.c_[xx.ravel(), yy.ravel()]


def export_tree(model, names, is_classifier, max_depth=TREE_MAX_DEPTH):
    """Рекурсія по tree_. root depth=0; вузол depth==max_depth → truncated, дітей не серіалізуємо."""
    t = model.tree_

    def node(i, depth):
        left, right = int(t.children_left[i]), int(t.children_right[i])
        is_leaf = left == -1
        raw = t.value[i]  # clf: (1, n_classes); reg: (1, 1)
        if is_classifier:
            counts = [float(c) for c in raw[0]]
            value = {
                "kind": "classification",
                "counts": counts,
                "predictedClass": int(np.argmax(raw[0])),
            }
        else:
            value = {"kind": "regression", "prediction": float(raw[0][0])}
        n = {
            "nodeId": int(i),
            "samples": int(t.n_node_samples[i]),
            "impurity": float(t.impurity[i]),
            "value": value,
        }
        if not is_leaf:
            fi = int(t.feature[i])
            n["feature"] = names[fi] if fi < len(names) else f"x{fi}"
            n["threshold"] = float(t.threshold[i])
            if depth < max_depth:
                n["left"] = node(left, depth + 1)
                n["right"] = node(right, depth + 1)
            else:
                n["truncated"] = True
        return n

    return node(0, 0)


def _empty_f64():
    return np.array([], dtype=np.float64)


def _empty_i32():
    return np.array([], dtype=np.int32)


# ─── Unsupervised (Ф3) ─────────────────────────────────────────────────────


def _fit_unsup(X_fit, spec, params):
    """Pipeline(scaler + model) для unsupervised. Poly ігнорується (K2)."""
    pre = dict(spec["preprocessing"])
    pre["polynomialDegree"] = 1
    steps = build_preprocessor(pre, X_fit.shape[1])
    Est = resolve_class(spec["algorithm"]["sklearnClass"])
    pipe = Pipeline(steps + [("model", Est(**params))])
    return pipe, steps


def _transform_scaled(pipe, steps, X_fit):
    """X у просторі, який бачив estimator (для метрик/trustworthiness). K5."""
    return pipe[:-1].transform(X_fit) if len(steps) > 0 else X_fit


def _cluster_metric_guard(X_model, labels):
    """silhouette/DB/CH визначені лише при 2 ≤ n_labels ≤ n_valid−1 (1.4)."""
    labels = np.asarray(labels)
    valid = labels != -1
    Xs, Ls = X_model[valid], labels[valid]
    n = len(Ls)
    n_lab = len(np.unique(Ls)) if n else 0
    ok = 2 <= n_lab <= n - 1
    return ok, valid, Xs, Ls


def _scene_centroids(pipe, steps, model, fx, fy, use_all):
    """Центри у RAW-просторі сцени (inverse_transform), стовпці fx/fy. K4/1.1/1.2."""
    centers = getattr(model, "cluster_centers_", None)
    if centers is None:
        centers = getattr(model, "means_", None)  # ОКРЕМИЙ if — не `a or b` на numpy (1.2)
    if centers is None:
        return None, None
    C = np.asarray(centers, dtype=float)
    if len(steps) > 0 and hasattr(pipe[:-1], "inverse_transform"):
        C = pipe[:-1].inverse_transform(C)  # назад у RAW (1.1)
    cols = [fx, fy] if use_all else [0, 1]
    if C.shape[1] <= max(cols):
        return None, None
    return C[:, cols[0]], C[:, cols[1]]


def _run_unsupervised(spec, t0):
    global _result_arrays
    ds = spec["dataset"]
    task = spec["task"]
    extras_req = spec.get("extras", [])
    collected_warnings = []

    with _warnings.catch_warnings(record=True) as w:
        _warnings.simplefilter("always")

        X, y, feat_all = build_dataset(ds)

        # Субсемпл для slow (K6): детермінований, зі стабільним порядком; guard y=None (2.3).
        max_samples = (spec.get("constraints") or {}).get("maxSamples")
        n_total = X.shape[0]
        if max_samples and n_total > max_samples:
            sel = np.random.RandomState(ds.get("randomState", 42)).choice(
                n_total, int(max_samples), replace=False
            )
            sel.sort()
            X = X[sel]
            if y is not None:
                y = y[sel]
            collected_warnings.append(
                f"Показано підвибірку {int(max_samples)} із {n_total} точок (ліміт швидкого рендера)."
            )

        nf = X.shape[1]
        params = dict(spec["algorithm"]["params"])

        # perplexity-кламп t-SNE (1.7): за наявністю параметра, не за algo_id.
        if "perplexity" in params:
            params["perplexity"] = float(
                min(float(params["perplexity"]), max(2.0, X.shape[0] - 1.0))
            )

        if task == "clustering":
            return _cluster_branch(
                spec, ds, X, y, feat_all, nf, params, extras_req, collected_warnings, w, t0
            )
        return _dimreduction_branch(
            spec, ds, X, y, feat_all, nf, params, extras_req, collected_warnings, w, t0
        )


def _cluster_branch(spec, ds, X, y, feat_all, nf, params, extras_req, warns, w, t0):
    global _result_arrays
    fx = min(int(ds.get("featureX", 0)), nf - 1)
    fy = min(int(ds.get("featureY", 1)), nf - 1)
    use_all = bool(ds.get("useAllFeatures", False)) and nf > 2
    X_fit = X if use_all else X[:, [fx, fy]]

    pipe, steps = _fit_unsup(X_fit, spec, params)
    pipe.fit(X_fit)
    model = pipe[-1]
    X_model = _transform_scaled(pipe, steps, X_fit)
    labels = np.asarray(
        model.labels_ if hasattr(model, "labels_") else pipe.predict(X_fit)
    )

    ok, valid, Xs, Ls = _cluster_metric_guard(X_model, labels)
    metrics = {}
    if ok:
        metrics["silhouette"] = float(M.silhouette_score(Xs, Ls))
        metrics["davies_bouldin"] = float(M.davies_bouldin_score(Xs, Ls))
        metrics["calinski_harabasz"] = float(M.calinski_harabasz_score(Xs, Ls))
    else:
        warns.append("Замало валідних кластерів для silhouette/DB/CH (треба 2 ≤ кластерів ≤ N−1).")
    if hasattr(model, "inertia_"):
        metrics["inertia"] = float(model.inertia_)
    # ARI/NMI — лише дискретні істинні мітки (metadata, не dtype) (1.12).
    if y is not None and ds.get("labelsDiscrete", False):
        metrics["ari"] = float(M.adjusted_rand_score(y, labels))
        metrics["nmi"] = float(M.normalized_mutual_info_score(y, labels))
    metrics["n_clusters_found"] = float(len(set(labels.tolist()) - {-1}))
    # n_noise — capability (2.2): DBSCAN або наявність -1.
    if hasattr(model, "core_sample_indices_") or bool(np.any(labels == -1)):
        metrics["n_noise"] = float(int((labels == -1).sum()))

    extras_shape = {}
    centroids_x = centroids_y = _empty_f64()
    sil_values = _empty_f64()
    db_x = db_y = _empty_f64()
    db_z = _empty_i32()
    db_proba_z = _empty_f64()

    if "centroids" in extras_req:
        cx, cy = _scene_centroids(pipe, steps, model, fx, fy, use_all)
        if cx is not None:
            centroids_x = np.asarray(cx, dtype=np.float64)
            centroids_y = np.asarray(cy, dtype=np.float64)
            extras_shape["centroids"] = True

    if "silhouette" in extras_req and ok:
        sil_full = np.full(labels.shape[0], np.nan, dtype=np.float64)
        sil_full[valid] = M.silhouette_samples(Xs, Ls)  # FULL length, NaN для шуму (1.5)
        sil_values = sil_full
        extras_shape["silhouette"] = True
        extras_shape["silhouetteAvg"] = float(np.nanmean(sil_full))

    # Межі — лише fit-простір 2D + predict (K4/1.11). Grid у СИРИХ fx/fy.
    if X_fit.shape[1] == 2 and hasattr(model, "predict"):
        scene_xy = X[:, [fx, fy]]
        if "decision-boundary" in extras_req:
            x_axis, y_axis, grid = _grid(scene_xy)
            db_x = np.asarray(x_axis, dtype=np.float64)
            db_y = np.asarray(y_axis, dtype=np.float64)
            db_z = np.asarray(pipe.predict(grid), dtype=np.int32)
            extras_shape["decisionBoundary"] = {"nx": GRID, "ny": GRID, "kind": "cluster-region"}
            if "proba-surface" in extras_req and hasattr(model, "predict_proba"):
                pz = pipe.predict_proba(grid)
                db_proba_z = np.asarray(pz.max(axis=1), dtype=np.float64)
                extras_shape["probaSurface"] = {
                    "nx": GRID, "ny": GRID, "mode": "confidence",
                    "classLabel": None, "kind": "cluster-responsibility",
                }

    scene_x = X[:, fx]
    scene_y = X[:, fy]
    feat_names_scene = [feat_all[fx], feat_all[fy]]

    for warning in w:
        warns.append(str(warning.message))

    _result_arrays = {
        "xTrain": np.asarray(scene_x, dtype=np.float64),
        "yTrainCoord": np.asarray(scene_y, dtype=np.float64),
        "xTest": _empty_f64(),
        "yTestCoord": _empty_f64(),
        "labelsTrain": np.asarray(labels, dtype=np.int32),
        "labelsTest": _empty_i32(),
        "predTest": _empty_i32(),
        "dbXAxis": db_x, "dbYAxis": db_y, "dbZ": db_z, "dbProbaZ": db_proba_z,
        "rocFpr": _empty_f64(), "rocTpr": _empty_f64(),
        "prPrecision": _empty_f64(), "prRecall": _empty_f64(),
        "regCurveX": _empty_f64(), "regCurveY": _empty_f64(),
        "centroidsX": centroids_x, "centroidsY": centroids_y,
        "silhouetteValues": sil_values,
    }
    return json.dumps({
        "ok": True,
        "timingMs": py_float((time.perf_counter() - t0) * 1000),
        "metrics": metrics,
        "metricsTrain": None,
        "warnings": warns,
        "scene": {"featureNames": feat_names_scene},
        "sceneMeta": {"labelsTrainDType": "int32", "labelsSemantic": "cluster"},
        "extrasShape": extras_shape,
    })


def _dimreduction_branch(spec, ds, X, y, feat_all, nf, params, extras_req, warns, w, t0):
    global _result_arrays
    # n_components ≤ min(n_features, n_samples) (аудит PCA) — інакше sklearn кине помилку.
    if "n_components" in params:
        cap = int(min(nf, X.shape[0]))
        params["n_components"] = int(max(2, min(int(params["n_components"]), cap)))
    pipe, steps = _fit_unsup(X, spec, params)
    X_model = pipe[:-1].fit_transform(X) if len(steps) > 0 else X
    model = pipe[-1]
    Z = np.asarray(model.fit_transform(X_model), dtype=np.float64)
    if Z.shape[1] < 2:
        raise ValueError("Проєкція повернула менше 2 компонент.")

    metrics = {}
    extras_shape = {}
    if hasattr(model, "explained_variance_ratio_"):
        evr = np.asarray(model.explained_variance_ratio_, dtype=float)
        metrics["explained_variance"] = float(evr[:2].sum())
        extras_shape["explainedVariance"] = {
            "ratios": evr.tolist(), "cumulative": np.cumsum(evr).tolist(),
        }
    else:  # t-SNE тощо — trustworthiness на preprocessed X (1.8)
        k = int(min(5, max(1, X_model.shape[0] // 2 - 1)))
        metrics["trustworthiness"] = float(trustworthiness(X_model, Z[:, :2], n_neighbors=k))

    # Мітки для фарбування: дискретні (клас) або неперервні (swiss-roll t).
    discrete = bool(ds.get("labelsDiscrete", False))
    if y is None:
        labels = _empty_f64()
        meta = {"labelsTrainDType": "empty", "labelsSemantic": "none"}
    elif discrete:
        labels = np.asarray(y, dtype=np.int32)
        meta = {"labelsTrainDType": "int32", "labelsSemantic": "class"}
    else:
        labels = np.asarray(y, dtype=np.float64)
        meta = {"labelsTrainDType": "float64", "labelsSemantic": "continuous"}

    for warning in w:
        warns.append(str(warning.message))

    _result_arrays = {
        "xTrain": np.asarray(Z[:, 0], dtype=np.float64),
        "yTrainCoord": np.asarray(Z[:, 1], dtype=np.float64),
        "xTest": _empty_f64(),
        "yTestCoord": _empty_f64(),
        "labelsTrain": labels,
        "labelsTest": _empty_i32() if discrete else _empty_f64(),
        "predTest": _empty_i32(),
        "dbXAxis": _empty_f64(), "dbYAxis": _empty_f64(),
        "dbZ": _empty_i32(), "dbProbaZ": _empty_f64(),
        "rocFpr": _empty_f64(), "rocTpr": _empty_f64(),
        "prPrecision": _empty_f64(), "prRecall": _empty_f64(),
        "regCurveX": _empty_f64(), "regCurveY": _empty_f64(),
        "centroidsX": _empty_f64(), "centroidsY": _empty_f64(),
        "silhouetteValues": _empty_f64(),
    }
    return json.dumps({
        "ok": True,
        "timingMs": py_float((time.perf_counter() - t0) * 1000),
        "metrics": metrics,
        "metricsTrain": None,
        "warnings": warns,
        "scene": {"featureNames": ["Компонента 1", "Компонента 2"]},
        "sceneMeta": meta,
        "extrasShape": extras_shape,
    })


# ─── Аналіз (Ф4): криві навчання ────────────────────────────────────────
# Другий вид обчислення. Розгалуження ЛИШЕ за analysis.kind (вісь, паралельна до
# task-гілок). Значення свіпу приходять готовим списком із JS (реєстр = джерело).


def _safe_float(x):
    """NaN/inf → None (валідний JSON; JSON.parse у браузері не приймає NaN)."""
    x = float(x)
    return x if np.isfinite(x) else None


def _mean_std(arr):
    a = np.asarray(arr, dtype=float)
    return _safe_float(np.nanmean(a)), _safe_float(np.nanstd(a))


def _coerce_sweep(v, kind):
    """Тип свіп-значення з дескриптора (не з estimator-default). int тримає int (KNN k)."""
    return int(round(float(v))) if kind == "int" else float(v)


def _emit(done, total):
    fn = globals().get("__emit_progress__")
    if fn is not None:
        fn(done, total)


def _split_random_state(spec):
    return int(spec.get("split", {}).get("randomState", 42))


def _make_cv(spec, folds, is_clf):
    """Детермінований splitter: не покладаємось на cv=int (той дає shuffle=False)."""
    rs = _split_random_state(spec)
    n = int(folds)
    if is_clf:
        return StratifiedKFold(n_splits=n, shuffle=True, random_state=rs)
    return KFold(n_splits=n, shuffle=True, random_state=rs)


def _supervised_design(spec):
    """
    Той самий вибір ознак + preprocessing, що й сцена (_run_supervised) — щоб крива
    відповідала моделі, яку бачить користувач (L5). Split сцени НЕ переюзається:
    криві крос-валідуються (див. _make_cv).
    """
    ds = spec["dataset"]
    is_clf = spec["task"] == "classification"
    X, y, _feat = build_dataset(ds)
    nf = X.shape[1]
    fx = min(int(ds.get("featureX", 0)), nf - 1)
    fy = min(int(ds.get("featureY", 1)), nf - 1)
    if is_clf:
        use_all = bool(ds.get("useAllFeatures", False)) and nf > 2
        Xin = X if use_all else X[:, [fx, fy]]
    else:
        use_all = bool(ds.get("useAllFeatures", False)) and nf > 1
        Xin = X if use_all else X[:, [fx]]
    Est = resolve_class(spec["algorithm"]["sklearnClass"])
    base = dict(spec["algorithm"]["params"])
    return Xin, y, spec["preprocessing"], Est, base, is_clf


def _validation_curve(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    sweep, scoring = an["sweep"], an["scoring"]
    cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    values = sweep["values"]
    tr_m, tr_s, te_m, te_s = [], [], [], []  # чотири ОКРЕМІ списки
    for i, v in enumerate(values):
        params = {**base, sweep["param"]: _coerce_sweep(v, sweep["valueKind"])}
        pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**params))])
        out = cross_validate(
            pipe, Xin, y, cv=cv, scoring=scoring,
            return_train_score=True, error_score=np.nan,
        )
        a, b = _mean_std(out["train_score"])
        c, d = _mean_std(out["test_score"])
        tr_m.append(a); tr_s.append(b); te_m.append(c); te_s.append(d)
        _emit(i + 1, len(values))
    return {
        "kind": "validation-curve", "param": sweep["param"], "values": list(values),
        "scoring": scoring, "trainMean": tr_m, "trainStd": tr_s,
        "testMean": te_m, "testStd": te_s,
    }


def _learning_curve(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**base))])
    sizes, tr, te = learning_curve(
        pipe, Xin, y, train_sizes=an["trainFractions"], cv=cv, scoring=an["scoring"],
        shuffle=True, random_state=_split_random_state(spec), error_score=np.nan,
    )
    tr_ms = [_mean_std(r) for r in tr]
    te_ms = [_mean_std(r) for r in te]
    return {
        "kind": "learning-curve", "scoring": an["scoring"],
        "trainSizes": [int(s) for s in sizes],
        "trainMean": [m for m, _ in tr_ms], "trainStd": [s for _, s in tr_ms],
        "testMean": [m for m, _ in te_ms], "testStd": [s for _, s in te_ms],
    }


def _cv_scores(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**base))])
    sc = cross_validate(pipe, Xin, y, cv=cv, scoring=an["scoring"], error_score=np.nan)[
        "test_score"
    ]
    m, s = _mean_std(sc)
    return {
        "kind": "cv-scores", "scoring": an["scoring"], "folds": int(an["cv"]["folds"]),
        "scores": [_safe_float(x) for x in sc], "mean": m, "std": s,
    }


def _within_cluster_ss(X, labels):
    """Генеричний WCSS у просторі estimator — для моделей без inertia_ (Agglomerative)."""
    total = 0.0
    for lab in np.unique(labels):
        Xc = X[labels == lab]
        if len(Xc):
            total += float(((Xc - Xc.mean(axis=0)) ** 2).sum())
    return total


def _elbow(spec, an):
    ds = spec["dataset"]
    X, y, _feat = build_dataset(ds)
    nf = X.shape[1]
    fx = min(int(ds.get("featureX", 0)), nf - 1)
    fy = min(int(ds.get("featureY", 1)), nf - 1)
    use_all = bool(ds.get("useAllFeatures", False)) and nf > 2
    X_fit = X if use_all else X[:, [fx, fy]]
    base = dict(spec["algorithm"]["params"])
    values = an["sweep"]["values"]
    wcss, sil, source = [], [], None
    for i, k in enumerate(values):
        pipe, steps = _fit_unsup(X_fit, spec, {**base, "n_clusters": int(k)})
        pipe.fit(X_fit)
        model = pipe[-1]
        X_model = _transform_scaled(pipe, steps, X_fit)
        labels = np.asarray(
            model.labels_ if hasattr(model, "labels_") else pipe.predict(X_fit)
        )
        if hasattr(model, "inertia_"):
            wcss.append(_safe_float(model.inertia_))
            source = "model-inertia"
        else:
            wcss.append(_safe_float(_within_cluster_ss(X_model, labels)))
            source = source or "computed-wcss"
        ok, _valid, Xs, Ls = _cluster_metric_guard(X_model, labels)
        sil.append(_safe_float(M.silhouette_score(Xs, Ls)) if ok else None)
        _emit(i + 1, len(values))
    return {
        "kind": "elbow", "param": "n_clusters", "values": [int(k) for k in values],
        "wcss": wcss, "silhouette": sil, "source": source or "computed-wcss",
    }


_ANALYSIS = {
    "validation-curve": _validation_curve,
    "learning-curve": _learning_curve,
    "cv-scores": _cv_scores,
    "elbow": _elbow,
}


def run_analysis(spec_json: str, analysis_json: str) -> str:
    t0 = time.perf_counter()
    try:
        spec = json.loads(spec_json)
        an = json.loads(analysis_json)
        kind = an["kind"]
        if kind not in _ANALYSIS:
            raise ValueError(f"Невідомий вид аналізу: {kind!r}")
        res = _ANALYSIS[kind](spec, an)
        return json.dumps(
            {"ok": True, "result": res, "timingMs": (time.perf_counter() - t0) * 1000}
        )
    except ValueError as e:
        return json.dumps(
            {"ok": False, "code": "validation-error", "message": str(e),
             "traceback": traceback.format_exc()}
        )
    except Exception as e:  # noqa: BLE001
        return json.dumps(
            {"ok": False, "code": "python-error", "message": str(e),
             "traceback": traceback.format_exc()}
        )


def _run(spec_json: str, t0: float) -> str:
    """Диспетчер за task — 4 гілки total (K1): supervised (clf/reg) або unsupervised."""
    spec = json.loads(spec_json)
    if spec["task"] in ("clustering", "dim-reduction"):
        return _run_unsupervised(spec, t0)
    return _run_supervised(spec, t0)


def run_experiment(spec_json: str) -> str:
    global _result_arrays
    t0 = time.perf_counter()
    try:
        return _run(spec_json, t0)
    except ValueError as e:
        _result_arrays = {}
        return json.dumps(
            {"ok": False, "code": "validation-error", "message": str(e),
             "traceback": traceback.format_exc()}
        )
    except Exception as e:  # noqa: BLE001
        _result_arrays = {}
        return json.dumps(
            {"ok": False, "code": "python-error", "message": str(e),
             "traceback": traceback.format_exc()}
        )


def _run_supervised(spec: dict, t0: float) -> str:
    global _result_arrays
    ds = spec["dataset"]
    task = spec["task"]
    extras_req = spec.get("extras", [])
    is_clf = task == "classification"
    collected_warnings = []

    with _warnings.catch_warnings(record=True) as w:
        _warnings.simplefilter("always")

        X, y, feat_all = build_dataset(ds)
        nf = X.shape[1]
        fx = min(int(ds.get("featureX", 0)), nf - 1)
        fy = min(int(ds.get("featureY", 1)), nf - 1)

        # Вибір ознак — task-aware (J2/J8).
        if is_clf:
            use_all = bool(ds.get("useAllFeatures", False)) and nf > 2
            X_model_input = X if use_all else X[:, [fx, fy]]
            scene_xy = X[:, [fx, fy]]  # 2D-сцена
            feat_names_scene = [feat_all[fx], feat_all[fy]]
        else:
            use_all = bool(ds.get("useAllFeatures", False)) and nf > 1
            X_model_input = X if use_all else X[:, [fx]]  # ОДНА ознака
            scene_x1 = X[:, fx]
            feat_names_scene = [feat_all[fx], "y"]

        # Локалізовані базові імена для extras (J8.5); фолбек — обрані/усі рідні.
        feat_base = ds.get("featureNamesBase")
        if not feat_base:
            if use_all:
                feat_base = list(feat_all)
            elif is_clf:
                feat_base = [feat_all[fx], feat_all[fy]]
            else:
                feat_base = [feat_all[fx]]

        # Спліт за індексами → сцена і модельний вхід синхронні.
        split = spec["split"]
        idx = np.arange(len(X))
        stratify_arg = y if split.get("stratify") and is_clf else None
        idx_tr, idx_te = train_test_split(
            idx, test_size=split["testSize"], random_state=split["randomState"],
            stratify=stratify_arg,
        )
        X_tr, X_te = X_model_input[idx_tr], X_model_input[idx_te]
        y_tr, y_te = y[idx_tr], y[idx_te]

        if is_clf:
            sx_tr, sx_te = scene_xy[idx_tr, 0], scene_xy[idx_te, 0]
            sy_tr, sy_te = scene_xy[idx_tr, 1], scene_xy[idx_te, 1]
        else:
            sx_tr, sx_te = scene_x1[idx_tr], scene_x1[idx_te]
            sy_tr, sy_te = y_tr, y_te  # ціль по осі Y

        # KNN clamp.
        params = dict(spec["algorithm"]["params"])
        if "n_neighbors" in params and int(params["n_neighbors"]) > len(X_tr):
            params["n_neighbors"] = len(X_tr)
            collected_warnings.append(
                f"n_neighbors зменшено до {len(X_tr)} (розмір навчальної вибірки)."
            )

        steps = build_preprocessor(spec["preprocessing"], X_model_input.shape[1])
        Est = resolve_class(spec["algorithm"]["sklearnClass"])
        pipeline = Pipeline(steps + [("model", Est(**params))])
        pipeline.fit(X_tr, y_tr)
        model = pipeline[-1]

        y_pred_te = pipeline.predict(X_te)
        y_pred_tr = pipeline.predict(X_tr)

        # feat_out — імена ознак після препроцесингу (для extras).
        feat_out = list(feat_base)
        if len(steps) > 0:
            try:
                feat_out = list(pipeline[:-1].get_feature_names_out(feat_base))
            except Exception:  # noqa: BLE001
                feat_out = [f"f{i}" for i in range(getattr(model, "n_features_in_", len(feat_base)))]

        extras_shape = {}
        db_x = db_y = _empty_f64()
        db_z = _empty_i32()
        db_proba_z = _empty_f64()
        roc_fpr = roc_tpr = pr_prec = pr_rec = _empty_f64()
        reg_cx = reg_cy = _empty_f64()

        # ── Задаче-специфічна частина ─────────────────────────────
        if is_clf:
            try:
                proba_te = pipeline.predict_proba(X_te)
                proba_tr = pipeline.predict_proba(X_tr)
            except (AttributeError, ValueError):
                proba_te = proba_tr = None
            classes = model.classes_
            is_binary = (
                len(classes) == 2 and proba_te is not None
                and proba_te.shape[1] == 2 and len(np.unique(y_te)) == 2
            )
            metrics = clf_metrics(y_te, y_pred_te, proba_te, is_binary)
            metrics_train = clf_metrics(y_tr, y_pred_tr, proba_tr, is_binary)
            if len(set(np.unique(y_pred_te))) < len(classes):
                collected_warnings.append("Деякі класи не передбачені; їх precision=0.")

            draw_boundary = X_model_input.shape[1] == 2
            if draw_boundary and "decision-boundary" in extras_req:
                x_axis, y_axis, grid = _grid(scene_xy)
                db_x = np.asarray(x_axis, dtype=np.float64)
                db_y = np.asarray(y_axis, dtype=np.float64)
                db_z = np.asarray(pipeline.predict(grid), dtype=np.int32)
                extras_shape["decisionBoundary"] = {"nx": GRID, "ny": GRID}
                if "proba-surface" in extras_req and proba_te is not None:
                    pz = pipeline.predict_proba(grid)
                    proba_z = pz[:, 1] if is_binary else pz.max(axis=1)
                    db_proba_z = np.asarray(proba_z, dtype=np.float64)
                    extras_shape["probaSurface"] = {
                        "nx": GRID, "ny": GRID,
                        "mode": "p1" if is_binary else "confidence",
                        "classLabel": str(classes[1]) if is_binary else None,
                    }

            cm = M.confusion_matrix(y_te, y_pred_te, labels=classes)
            extras_shape["confusionMatrix"] = {
                "matrix": cm.tolist(), "labels": [str(c) for c in classes],
            }
            if is_binary:
                fpr, tpr, _ = M.roc_curve(y_te, proba_te[:, 1])
                prec, rec, _ = M.precision_recall_curve(y_te, proba_te[:, 1])
                roc_fpr = np.asarray(fpr, dtype=np.float64)
                roc_tpr = np.asarray(tpr, dtype=np.float64)
                pr_prec = np.asarray(prec, dtype=np.float64)
                pr_rec = np.asarray(rec, dtype=np.float64)
                extras_shape["rocAuc"] = py_float(M.roc_auc_score(y_te, proba_te[:, 1]))
        else:
            classes = None
            metrics = reg_metrics(y_te, y_pred_te)
            metrics_train = reg_metrics(y_tr, y_pred_tr)
            # regressionCurve — лише коли pipeline отримує рівно 1 raw-ознаку (J2).
            if X_model_input.shape[1] == 1 and "regression-curve" in extras_req:
                lo, hi = X_model_input[:, 0].min(), X_model_input[:, 0].max()
                xs = np.linspace(lo, hi, CURVE_POINTS).reshape(-1, 1)
                reg_cx = np.asarray(xs.ravel(), dtype=np.float64)
                reg_cy = np.asarray(pipeline.predict(xs), dtype=np.float64)
                extras_shape["regressionCurve"] = True

        # ── Capability-extras (генерично, hasattr + in extras_req) ─────────
        if "coefficients" in extras_req and hasattr(model, "coef_"):
            coef = np.asarray(model.coef_, dtype=float)
            values = None
            aggregation = "none"
            if coef.ndim == 1:
                values = coef.tolist()
            elif coef.ndim == 2 and coef.shape[1] == len(feat_out):
                values = np.linalg.norm(coef, axis=0).tolist()
                aggregation = "l2-norm-over-outputs"
            if values is not None:
                ic = np.ravel(getattr(model, "intercept_", [0.0]))
                intercept = float(ic[0]) if ic.size == 1 else ic.tolist()
                extras_shape["coefficients"] = {
                    "names": list(feat_out[:len(values)]),
                    "values": values, "intercept": intercept, "aggregation": aggregation,
                }

        if "feature-importance" in extras_req and hasattr(model, "feature_importances_"):
            vals = np.asarray(model.feature_importances_, dtype=float)
            names = list(feat_out) if len(feat_out) == len(vals) else [f"x{i}" for i in range(len(vals))]
            extras_shape["featureImportance"] = {"names": names, "values": vals.tolist()}

        if "tree-structure" in extras_req and hasattr(model, "tree_"):
            extras_shape["treeStructure"] = export_tree(model, feat_out, is_clf)
            if is_clf:
                extras_shape["treeClassNames"] = [str(c) for c in classes]

        if "loss-curve" in extras_req and hasattr(model, "loss_curve_"):
            extras_shape["lossCurve"] = [float(v) for v in model.loss_curve_]

        for warning in w:
            collected_warnings.append(str(warning.message))

    label_dtype = np.int32 if is_clf else np.float64
    _result_arrays = {
        "xTrain": np.asarray(sx_tr, dtype=np.float64),
        "yTrainCoord": np.asarray(sy_tr, dtype=np.float64),
        "xTest": np.asarray(sx_te, dtype=np.float64),
        "yTestCoord": np.asarray(sy_te, dtype=np.float64),
        "labelsTrain": np.asarray(y_tr, dtype=label_dtype),
        "labelsTest": np.asarray(y_te, dtype=label_dtype),
        "predTest": np.asarray(y_pred_te, dtype=label_dtype),
        "dbXAxis": db_x, "dbYAxis": db_y, "dbZ": db_z, "dbProbaZ": db_proba_z,
        "rocFpr": roc_fpr, "rocTpr": roc_tpr, "prPrecision": pr_prec, "prRecall": pr_rec,
        "regCurveX": reg_cx, "regCurveY": reg_cy,
    }

    return json.dumps(
        {
            "ok": True,
            "timingMs": py_float((time.perf_counter() - t0) * 1000),
            "metrics": metrics,
            "metricsTrain": metrics_train,
            "warnings": collected_warnings,
            "scene": {"featureNames": feat_names_scene},
            "sceneMeta": {
                "labelsTrainDType": "int32" if is_clf else "float64",
                "labelsSemantic": "class" if is_clf else "continuous",
            },
            "extrasShape": extras_shape,
        }
    )
