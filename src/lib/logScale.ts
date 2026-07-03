export function valueToSlider(value: number, min: number, max: number): number {
  return (Math.log10(value) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))
}

export function sliderToValue(pos: number, min: number, max: number): number {
  return Math.pow(10, Math.log10(min) + pos * (Math.log10(max) - Math.log10(min)))
}
