-- Run this in MySQL Workbench or mysql CLI before Django migrations
CREATE DATABASE IF NOT EXISTS student_erp_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional: create a dedicated DB user (replace password in backend/.env)
-- CREATE USER 'erp_user'@'localhost' IDENTIFIED BY 'StrongPassword@123';
-- GRANT ALL PRIVILEGES ON student_erp_db.* TO 'erp_user'@'localhost';
-- FLUSH PRIVILEGES;
