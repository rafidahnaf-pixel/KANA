/* "Cek Muat" perangkat di dalam tas — murni sisi klien, memakai dimensi pada spesifikasi produk. */

export const BAG_DEVICES = [
  {
    id: 'phone-61',
    label: 'HP 6.1"',
    labelEn: 'Phone 6.1"',
    hint: 'mis. iPhone 15 / Galaxy S24',
    hintEn: 'e.g. iPhone 15 / Galaxy S24',
    width: 7.2,
    height: 14.8,
    thickness: 0.8,
  },
  {
    id: 'phone-67',
    label: 'HP 6.7"',
    labelEn: 'Phone 6.7"',
    hint: 'mis. iPhone 15 Pro Max',
    hintEn: 'e.g. iPhone 15 Pro Max',
    width: 7.8,
    height: 16.3,
    thickness: 0.9,
  },
  {
    id: 'tablet-11',
    label: 'Tablet 11"',
    labelEn: 'Tablet 11"',
    hint: 'posisi berdiri',
    hintEn: 'standing upright',
    width: 17.8,
    height: 24.8,
    thickness: 0.6,
  },
  {
    id: 'laptop-13',
    label: 'Laptop 13"',
    labelEn: 'Laptop 13"',
    hint: 'mis. MacBook Air 13"',
    hintEn: 'e.g. MacBook Air 13"',
    width: 21.5,
    height: 30.5,
    thickness: 1.6,
  },
]

export function evaluateBagFit(bag, device) {
  if (!bag || !device) return null
  const orientationFlat = device.width <= bag.width && device.height <= bag.height
  const orientationSide = device.width <= bag.height && device.height <= bag.width
  const fits = orientationFlat || orientationSide
  const thicknessOk = device.thickness <= bag.depth
  return { fits: fits && thicknessOk, thicknessOk, flat: orientationFlat }
}

export function formatDeviceSize(device) {
  return `${device.width} × ${device.height} cm`
}
