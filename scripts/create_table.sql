-- Script SQL: Creación de la tabla productos
-- Compatible con SQLite y MySQL/MariaDB

CREATE TABLE IF NOT EXISTS productos (
  id          INTEGER         PRIMARY KEY AUTOINCREMENT,
  nombre      VARCHAR(100)    NOT NULL,
  descripcion VARCHAR(255)    DEFAULT '',
  precio      DECIMAL(10, 2)  NOT NULL,
  stock       INTEGER         NOT NULL DEFAULT 0,
  estado      VARCHAR(20)     NOT NULL DEFAULT 'ACTIVO'
);

-- Datos de prueba (opcional)
INSERT INTO productos (nombre, descripcion, precio, stock, estado)
VALUES
  ('Laptop Gamer',   'Procesador i7, 16GB RAM, RTX 3060',  1200.00, 5,  'ACTIVO'),
  ('Mouse Inalámbrico', 'DPI ajustable, batería recargable', 35.99, 20, 'ACTIVO'),
  ('Teclado Mecánico',  'Switch Cherry MX Red, RGB',         89.50, 12, 'ACTIVO');
