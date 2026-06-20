FROM node:20-alpine

# Tentukan direktori kerja
WORKDIR /app

# Salin file package.json dan install dependency
COPY package*.json ./
RUN npm ci --only=production

# Salin seluruh kode aplikasi (server dan folder public)
COPY server.js ./
COPY public/ ./public/

# Buat direktori data untuk database JSON (persistency volume jika diperlukan)
RUN mkdir -p data

# Expose port yang digunakan Express (3000)
EXPOSE 3000

# Set environment variable untuk production
ENV NODE_ENV=production
ENV PORT=3000

# Jalankan server
CMD ["node", "server.js"]
