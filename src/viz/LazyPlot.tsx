// Окремий файл, щоб Plotly (~1 МБ) не потрапив у main bundle — тільки lazy import.
import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-dist-min'

const LazyPlot = createPlotlyComponent(Plotly)

export default LazyPlot
