/**
 * WintDB - Web Server
 * 
 * Простой Node.js HTTP-сервер для раздачи production-сборки Vite.
 * Автоматически открывает браузер при запуске.
 * 
 * Использование:
 *   node server.js          # Запуск на порту 3000
 *   PORT=8080 node server.js # Запуск на указанном порту
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const DIST_DIR = path.join(__dirname, 'dist');
const HOST = '127.0.0.1';

// MIME-типы для статических файлов
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
};

/**
 * Определяет MIME-тип по расширению файла
 */
function getMimeType(ext) {
  return MIME_TYPES[ext] || 'application/octet-stream';
}

/**
 * Обрабатывает входящий HTTP-запрос
 */
function handleRequest(req, res) {
  // Разрешаем CORS для локальной разработки
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Нормализуем путь запроса
  let requestPath = req.url.split('?')[0]; // Убираем query-параметры
  
  // Если путь корневой или не содержит расширения — отдаём index.html (SPA)
  if (requestPath === '/' || !path.extname(requestPath)) {
    requestPath = '/index.html';
  }

  const filePath = path.join(DIST_DIR, requestPath);
  
  // Проверяем, что файл находится внутри DIST_DIR (безопасность)
  const resolvedPath = path.resolve(filePath);
  if (!resolvedPath.startsWith(path.resolve(DIST_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Читаем и отдаём файл
  fs.readFile(resolvedPath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // Если файл не найден, отдаём index.html (SPA routing)
        const indexPath = path.join(DIST_DIR, 'index.html');
        fs.readFile(indexPath, (err2, data2) => {
          if (err2) {
            res.writeHead(500);
            res.end('Internal Server Error');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(data2);
        });
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': getMimeType(ext) });
    res.end(data);
  });
}

/**
 * Запускает сервер и открывает браузер
 */
function startServer() {
  const server = http.createServer(handleRequest);

  server.listen(PORT, HOST, () => {
    const url = `http://${HOST}:${PORT}`;
    console.log('═══════════════════════════════════════════');
    console.log('  WintDB - Web Server');
    console.log('═══════════════════════════════════════════');
    console.log(`  Сервер запущен: ${url}`);
    console.log(`  Нажмите Ctrl+C для остановки`);
    console.log('═══════════════════════════════════════════');

    // Открываем браузер (кросс-платформенно)
    try {
      const platform = process.platform;
      let cmd;
      let args;
      
      if (platform === 'win32') {
        cmd = 'cmd';
        args = ['/c', 'start', url];
      } else if (platform === 'darwin') {
        cmd = 'open';
        args = [url];
      } else {
        cmd = 'xdg-open';
        args = [url];
      }

      const { spawn } = require('child_process');
      const child = spawn(cmd, args, {
        stdio: 'ignore',
        detached: true,
      });
      child.unref();
    } catch (e) {
      console.log('  Не удалось автоматически открыть браузер.');
      console.log(`  Откройте вручную: ${url}`);
    }
  });

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n  Сервер остановлен.');
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n  Сервер остановлен.');
    process.exit(0);
  });
}

// Проверяем наличие dist-папки
if (!fs.existsSync(DIST_DIR)) {
  console.error('ОШИБКА: Папка "dist" не найдена!');
  console.error('Сначала выполните сборку: npm run build');
  process.exit(1);
}

startServer();