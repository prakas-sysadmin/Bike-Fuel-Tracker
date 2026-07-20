# Bike Fuel Tracker – PRD

## Overview
Offline-first React Native + Expo mobile app for tracking bike fuel refills, auto-calculating mileage (KM/L), and analysing fuel spend.

## Tech
- **Frontend:** Expo Router (SDK 54), React Native 0.81, TypeScript
- **Storage:** AsyncStorage (local, offline-first)
- **Charts:** react-native-gifted-charts + react-native-svg
- **Export:** expo-print (PDF) + xlsx (Excel) + native CSV; expo-sharing
- **Backend:** None (fully local)
- **Auth:** None (single user)

## Screens
1. **Home** — Hero mileage card, 4 metric tiles, Add Fuel CTA + FAB
2. **Add / Edit Fuel** (modal) — Date, Time, Price/L, Amount, Liters (auto-calc), Odometer, Pump, Location, Notes with validation (odometer ≥ prev max, positive numbers)
3. **History** — Search, month filter chips, sort cycler, entry cards with distance & mileage, edit & delete with confirmation modal
4. **Statistics** — 9 KPIs, Mileage-trend line chart, Monthly-expense & Distance bar charts
5. **Reports** — Daily/Weekly/Monthly/Yearly/Custom range picker, live summary, export to PDF / Excel / CSV via native share sheet
6. **Settings** — Currency (₹/$/€/£/¥), Fuel Type (Petrol/Diesel/Premium/CNG), Distance & Volume units, Clear All Data

## Data Model
```
FuelEntry {
  id, date (yyyy-mm-dd), time (HH:mm),
  odometer, liters, amountPaid, pricePerLiter,
  petrolPump?, location?, notes?, createdAt
}
Settings { currency, distanceUnit, volumeUnit, fuelType }
```
Distance & mileage are computed at read-time from a chronologically sorted list.

## Business Enhancement
The **Reports → PDF/Excel/CSV export with native share** turns this from a personal tracker into a shareable log — perfect for delivery riders, fleet operators, and business travellers who need to submit fuel expense reports to employers or claim tax deductions.

## Known Limitations (deferred, not blockers)
- Refuel / service / insurance reminders (notifications)
- Google Drive / cloud backup & restore
- PIN / biometric app lock
- Light-mode theme (dark ships as default)
