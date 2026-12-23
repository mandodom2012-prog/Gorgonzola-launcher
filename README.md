# Gorgonzola Client

Desktopowy projekt launchera Minecraft Java Edition dla Windows 10/11 x64, oparty na Electron.

## Uruchomienie lokalne
Wymagany Node.js 20 lub nowszy.
```bash
npm install
npm start
```

## Budowanie instalatora Windows
```bash
npm install
npm run dist
```
Instalator pojawi się w katalogu `dist`.

## Funkcje wersji 0.1.0
- Interfejs desktopowy z animowanym motywem fioletowo-czarnym.
- Nawigacja Start / Modyfikacje / Profile / Ustawienia.
- Wyszukiwanie projektów w publicznym API Modrinth.
- Lokalne profile zapisane w pamięci aplikacji.
- Zapisywanie motywu i intensywności animacji.
- GitHub Actions budujące instalator Windows.

## Kolejne etapy
- Oficjalne logowanie Microsoft i bezpieczne przechowywanie tokenów.
- Pobieranie wersji i bibliotek Minecraft Java.
- Uruchamianie gry i wybór konta/profilu.
- Instalowanie modów z kontrolą loadera, wersji gry i zależności.
- Konfiguracja RAM/Javy, kopie zapasowe, shadery i resource packi.

To działający szkielet interfejsu i katalogu Modrinth, a nie jeszcze kompletny launcher gry. Projekt nie omija autoryzacji Microsoft ani licencji Minecraft.
