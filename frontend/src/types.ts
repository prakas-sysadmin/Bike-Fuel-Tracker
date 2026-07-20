export type FuelEntry = {
  id: string;
  date: string; // ISO date yyyy-mm-dd
  time: string; // HH:mm
  odometer: number;
  liters: number;
  amountPaid: number;
  pricePerLiter: number;
  petrolPump?: string;
  location?: string;
  notes?: string;
  createdAt: number;
};

export type Settings = {
  currency: string; // e.g. '₹', '$'
  distanceUnit: string; // 'KM'
  volumeUnit: string; // 'L'
  fuelType: string; // 'Petrol'
};

export type ComputedEntry = FuelEntry & {
  distanceTravelled: number | null;
  mileage: number | null;
};
