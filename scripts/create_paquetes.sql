-- Script SQL: Creación de la tabla paquete
-- Compatible con SQLite y MySQL/MariaDB

CREATE TABLE IF NOT EXISTS paquete (
  id            INTEGER      PRIMARY KEY AUTOINCREMENT,
  codigo        VARCHAR(30)  NOT NULL UNIQUE,
  destinatario  VARCHAR(100) NOT NULL,
  fecha_ingreso DATE         NOT NULL
);
