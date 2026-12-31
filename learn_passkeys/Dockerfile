# ========== Stage 1: Build-Umgebung ==========
# Wir verwenden ein offizielles Node.js-Image als Basis.
# "alpine" ist eine sehr schlanke Linux-Distribution.
FROM node:18-alpine AS build

# Setze das Arbeitsverzeichnis im Container
WORKDIR /app

# Kopiere package.json und package-lock.json, um Abhängigkeiten zu installieren
COPY package*.json ./

# Installiere alle Projekt-Abhängigkeiten
RUN npm install

# Kopiere den restlichen Quellcode der Anwendung
COPY . .

# Erstelle den optimierten Production-Build
# Das Ergebnis landet im Ordner /app/dist
RUN npm run build


# ========== Stage 2: Produktions-Umgebung ==========
# Wir verwenden ein sehr schlankes Nginx-Image als Webserver.
FROM nginx:stable-alpine

# Kopiere die gebauten statischen Dateien aus der Build-Umgebung (Stage 1)
# in das Verzeichnis, aus dem Nginx die Webseiten ausliefert.
COPY --from=build /app/dist /usr/share/nginx/html

# Kopiere unsere eigene Nginx-Konfigurationsdatei.
# Diese sorgt dafür, dass client-seitiges Routing funktioniert.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Teile Docker mit, dass der Container auf Port 80 lauscht
EXPOSE 80

# Der Befehl, der beim Starten des Containers ausgeführt wird.
# Startet den Nginx-Webserver im Vordergrund.
CMD ["nginx", "-g", "daemon off;"]