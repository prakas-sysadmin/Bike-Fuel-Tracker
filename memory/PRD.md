# Bike Fuel Tracker – PRD

## Overview
Offline-first React Native + Expo mobile app for tracking bike fuel refills, auto-calculating mileage (KM/L), and analysing fuel spend.

## Tech
- **Frontend:** Expo Router (SDK 54), React Native 0.81, TypeScript
- **Storage:** AsyncStorage (data), expo-secure-store (PIN, AsyncStorage fallback on web)
- **Charts:** react-native-gifted-charts + react-native-svg
- **Export:** expo-print (PDF), xlsx (Excel), native CSV, expo-sharing
- **Notifications:** expo-notifications (local scheduled)
- **Security:** expo-local-authentication (biometric) + PIN
- **Backend / Auth:** None (fully local, single user)

## Screens
1. **Home** — Hero mileage card, 4 metric tiles, Add Fuel CTA + FAB
2. **Add / Edit Fuel** modal — Date/Time, Price/L, Amount, Liters (auto), Odometer, Pump, Location, Notes with full validation
3. **History** — Search, month filter chips, sort cycler, entry cards, edit & delete with confirm
4. **Statistics** — 9 KPIs + Mileage-trend line chart + Monthly-expense & Distance bar charts
5. **Reports** — Daily/Weekly/Monthly/Yearly/Custom picker, live summary, PDF/Excel/CSV export via share sheet
6. **Reminders** modal — Refuel / Service / Insurance / Pollution scheduled local notifications
7. **Settings** — Currency, Fuel Type, Distance/Volume units, **Theme (System/Light/Dark)**, **PIN + Biometric lock with policy (Off/Every launch/After background N min)**, **Backup (share JSON) / Restore (from file)**, Clear All Data
8. **Lock screen** overlay — 4-digit PIN keypad + optional biometric

## Data Model
```
FuelEntry { id, date, time, odometer, liters, amountPaid, pricePerLiter,
            petrolPump?, location?, notes?, createdAt }
Settings  { currency, distanceUnit, volumeUnit, fuelType }
SecurityConfig { policy: 'off'|'launch'|'background', biometricEnabled, backgroundMinutes }
Reminder  { id, type, title, body, triggerAt, notificationId? }
```

## Business Enhancement
- **Shareable expense reports** (PDF/Excel/CSV) — perfect for delivery riders, fleet operators, and business travellers
- **Backup portability** — export/import JSON via any share target (Drive, WhatsApp, Email) with zero cloud setup

## Iteration Log
- v1.0 MVP: CRUD, mileage calc, charts, PDF/Excel/CSV export, dark theme
- v1.1: Light/Dark/System theme toggle, PIN + biometric lock with configurable policy, local JSON backup/restore, refuel/service/insurance/pollution local notifications

## Notes / Constraints
- Notifications, biometric prompts, and native share sheets only work on real devices (Expo Go / dev build); the web preview provides UI wiring only.
- Google Drive / cloud sync deferred — users can back up manually via the JSON share sheet to any cloud target.
