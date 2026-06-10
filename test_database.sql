CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE posts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE comments (
  id INTEGER PRIMARY KEY,
  post_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO users (name, email) VALUES 
  ('Иван Иванов', 'ivan@example.com'),
  ('Петр Петров', 'petr@example.com'),
  ('Мария Сидорова', 'maria@example.com');

INSERT INTO posts (user_id, title, content) VALUES 
  (1, 'Первый пост', 'Это содержание первого поста'),
  (1, 'Второй пост', 'Это содержание второго поста'),
  (2, 'Пост о технологиях', 'Обсуждение современных технологий');

INSERT INTO comments (post_id, user_id, content) VALUES 
  (1, 2, 'Отличный пост!'),
  (1, 3, 'Согласна, очень полезно'),
  (2, 3, 'Интересная точка зрения');
