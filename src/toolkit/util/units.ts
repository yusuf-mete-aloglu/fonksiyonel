type Unit = { label: string, scale: number, offset?: number }
type UnitGroup = { names: [string, string], units: Unit[] }

export const unitGroups: UnitGroup[] = [
  { names: ['Uzunluk', 'Length'], units: [
    { label: 'mm', scale: 0.001 }, { label: 'cm', scale: 0.01 }, { label: 'm', scale: 1 }, { label: 'km', scale: 1000 },
    { label: 'in', scale: 0.0254 }, { label: 'ft', scale: 0.3048 }, { label: 'yd', scale: 0.9144 }, { label: 'mi', scale: 1609.344 },
  ] },
  { names: ['Kütle', 'Mass'], units: [
    { label: 'mg', scale: 0.000001 }, { label: 'g', scale: 0.001 }, { label: 'kg', scale: 1 }, { label: 't', scale: 1000 },
    { label: 'oz', scale: 0.028349523125 }, { label: 'lb', scale: 0.45359237 },
  ] },
  { names: ['Sıcaklık', 'Temperature'], units: [
    { label: '°C', scale: 1 }, { label: '°F', scale: 5 / 9, offset: -32 * 5 / 9 }, { label: 'K', scale: 1, offset: -273.15 },
  ] },
  { names: ['Hacim', 'Volume'], units: [
    { label: 'mL', scale: 0.001 }, { label: 'L', scale: 1 }, { label: 'm³', scale: 1000 },
    { label: 'US fl oz', scale: 0.0295735295625 }, { label: 'US gal', scale: 3.785411784 },
  ] },
  { names: ['Alan', 'Area'], units: [
    { label: 'cm²', scale: 0.0001 }, { label: 'm²', scale: 1 }, { label: 'km²', scale: 1_000_000 },
    { label: 'ha', scale: 10_000 }, { label: 'ft²', scale: 0.09290304 }, { label: 'ac', scale: 4046.8564224 },
  ] },
  { names: ['Hız', 'Speed'], units: [
    { label: 'm/s', scale: 1 }, { label: 'km/h', scale: 1 / 3.6 }, { label: 'mph', scale: 0.44704 }, { label: 'kn', scale: 1852 / 3600 },
  ] },
  { names: ['Dijital depolama', 'Digital storage'], units: [
    { label: 'B', scale: 1 }, { label: 'kB', scale: 1000 }, { label: 'MB', scale: 1_000_000 }, { label: 'GB', scale: 1_000_000_000 },
    { label: 'KiB', scale: 1024 }, { label: 'MiB', scale: 1024 ** 2 }, { label: 'GiB', scale: 1024 ** 3 },
  ] },
]

export function convertUnit(value: number, from: Unit, to: Unit) {
  return (value * from.scale + (from.offset ?? 0) - (to.offset ?? 0)) / to.scale
}
