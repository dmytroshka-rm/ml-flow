// plotly.js-dist-min не постачає власних типів. Дистрибутив структурно = plotly.js,
// тож перевикористовуємо типи з @types/plotly.js (встановлений транзитивно).
declare module 'plotly.js-dist-min' {
  import Plotly from 'plotly.js'
  export default Plotly
  export * from 'plotly.js'
}
