# Gorgonzola Client

Testowy launcher Minecraft Java Edition dla Windows 10/11 x64, oparty na Electron.

## Funkcje wersji 0.3.0
- Oficjalne logowanie Microsoft do Minecraft Java Edition.
- Szyfrowane lokalne przechowywanie tokenów kont (gdy system udostępnia Electron safeStorage) i przełączanie zapisanych kont.
- Pobieranie listy wydań Minecraft Java z manifestu Mojang.
- Profile z oddzielnymi katalogami gry i modów.
- Wyszukiwanie projektów typu mod w Modrinth oraz instalacja wymaganych zależności do profilu.
- Usuwanie plików JAR z profilu.
- Uruchamianie Vanilla oraz przygotowanie profilu Fabric z loaderem pobieranym z Fabric Meta.
- Wgrywanie skórki PNG na konto Minecraft.
- Ustawienie maksymalnej pamięci RAM, motywy i ograniczenie animacji.

## Ograniczenia testowej wersji
- Uruchamianie z modami jest przygotowane dla Fabric. Forge, NeoForge i Quilt nie są zintegrowane z uruchamianiem gry.
- Wgrywanie skórek zależy od uprawnień konta i walidacji wykonywanej przez usługi Minecraft.
- Nie wykonano jeszcze pełnego testu end-to-end logowania, pobierania gry, startu Fabric i wejścia do świata na komputerze Windows. Sukces kompilacji nie potwierdza tych czynności.
- Brak jeszcze automatycznego aktualizowania/usuwania modów według metadanych Modrinth, importu własnych JAR przez UI, backupów i pełnego konfiguratora shaderów/resource packów.

## Uruchomienie lokalne
Wymagany Node.js 20 lub nowszy. Uruchom npm install, a następnie npm start.

## Budowanie instalatora Windows
Uruchom npm install, a następnie npm run dist. Instalator pojawi się w katalogu dist.

Projekt nie omija logowania Microsoft ani licencji Minecraft Java Edition.
