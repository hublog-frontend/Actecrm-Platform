CREATE TABLE IF NOT EXISTS user_track (
  id INT NOT NULL AUTO_INCREMENT,
  user_id VARCHAR(20) NOT NULL,
  target_id INT NULL,
  action_type VARCHAR(50) NOT NULL,
  status VARCHAR(100) NOT NULL,
  details LONGTEXT NULL,
  updated_by VARCHAR(20) NULL,
  updated_by_name VARCHAR(100) NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_user_track_user_id (user_id, id),
  KEY idx_user_track_target_id (target_id, id),
  KEY idx_user_track_updated_by (updated_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
