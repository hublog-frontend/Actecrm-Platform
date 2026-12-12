-- =========================================================
-- Online Test / Assessment Module Tables (MySQL)
-- Run these queries in your CRM MySQL database
-- =========================================================

-- 1. Question Papers Master Table
CREATE TABLE IF NOT EXISTS test_papers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    test_code VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    instructions TEXT DEFAULT NULL,
    audience_type ENUM('both', 'crm_user', 'candidate') NOT NULL DEFAULT 'both',
    duration_minutes INT NOT NULL DEFAULT 30,
    pass_percentage DECIMAL(5, 2) NOT NULL DEFAULT 50.00,
    access_code VARCHAR(50) DEFAULT NULL,
    max_attempts INT NOT NULL DEFAULT 1,
    shuffle_questions TINYINT(1) NOT NULL DEFAULT 0,
    show_result_immediately TINYINT(1) NOT NULL DEFAULT 1,
    status ENUM('draft', 'published', 'closed') NOT NULL DEFAULT 'draft',
    created_by VARCHAR(100) DEFAULT NULL,
    created_by_name VARCHAR(150) DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_test_papers_status (status),
    INDEX idx_test_papers_audience (audience_type),
    INDEX idx_test_papers_code (test_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Sections Table (Section-wise structure inside a Question Paper)
CREATE TABLE IF NOT EXISTS test_sections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paper_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT DEFAULT NULL,
    section_order INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_test_sections_paper FOREIGN KEY (paper_id) REFERENCES test_papers(id) ON DELETE CASCADE,
    INDEX idx_test_sections_paper (paper_id, section_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 3. Questions Table (Supports MCQ & Written/Descriptive questions)
CREATE TABLE IF NOT EXISTS test_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paper_id INT NOT NULL,
    section_id INT NOT NULL,
    question_type ENUM('mcq', 'written') NOT NULL DEFAULT 'mcq',
    question_text TEXT NOT NULL,
    code_snippet TEXT DEFAULT NULL,
    marks DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    negative_marks DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    answer_guideline TEXT DEFAULT NULL,
    word_limit INT DEFAULT NULL,
    question_order INT NOT NULL DEFAULT 1,
    is_required TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_test_questions_paper FOREIGN KEY (paper_id) REFERENCES test_papers(id) ON DELETE CASCADE,
    CONSTRAINT fk_test_questions_section FOREIGN KEY (section_id) REFERENCES test_sections(id) ON DELETE CASCADE,
    INDEX idx_test_questions_paper_section (paper_id, section_id, question_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 4. MCQ Options Table
CREATE TABLE IF NOT EXISTS test_question_options (
    id INT AUTO_INCREMENT PRIMARY KEY,
    question_id INT NOT NULL,
    option_text TEXT NOT NULL,
    is_correct TINYINT(1) NOT NULL DEFAULT 0,
    option_order INT NOT NULL DEFAULT 1,
    CONSTRAINT fk_test_options_question FOREIGN KEY (question_id) REFERENCES test_questions(id) ON DELETE CASCADE,
    INDEX idx_test_options_question (question_id, option_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 5. Test Attempts Table (For both CRM Users and Interview Candidates)
CREATE TABLE IF NOT EXISTS test_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attempt_code VARCHAR(50) NOT NULL UNIQUE,
    paper_id INT NOT NULL,
    participant_type ENUM('crm_user', 'candidate') NOT NULL,
    crm_user_id VARCHAR(100) DEFAULT NULL,
    participant_name VARCHAR(150) NOT NULL,
    participant_email VARCHAR(150) DEFAULT NULL,
    participant_phone VARCHAR(50) DEFAULT NULL,
    branch_id INT DEFAULT NULL,
    branch_name VARCHAR(150) DEFAULT NULL,
    applied_position VARCHAR(150) DEFAULT NULL,
    experience_years VARCHAR(50) DEFAULT NULL,
    status ENUM('in_progress', 'submitted', 'auto_submitted') NOT NULL DEFAULT 'in_progress',
    evaluation_status ENUM('pending_review', 'evaluated', 'auto_evaluated') NOT NULL DEFAULT 'pending_review',
    total_questions INT NOT NULL DEFAULT 0,
    answered_count INT NOT NULL DEFAULT 0,
    total_marks DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    mcq_score DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    written_score DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    obtained_marks DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    result_status ENUM('pending', 'pass', 'fail') NOT NULL DEFAULT 'pending',
    tab_switch_count INT NOT NULL DEFAULT 0,
    time_taken_seconds INT NOT NULL DEFAULT 0,
    started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at DATETIME DEFAULT NULL,
    evaluated_by VARCHAR(100) DEFAULT NULL,
    evaluated_by_name VARCHAR(150) DEFAULT NULL,
    evaluated_at DATETIME DEFAULT NULL,
    evaluator_remarks TEXT DEFAULT NULL,
    CONSTRAINT fk_test_attempts_paper FOREIGN KEY (paper_id) REFERENCES test_papers(id) ON DELETE CASCADE,
    INDEX idx_test_attempts_paper (paper_id),
    INDEX idx_test_attempts_crm_user (crm_user_id),
    INDEX idx_test_attempts_phone (participant_phone),
    INDEX idx_test_attempts_eval_status (evaluation_status),
    INDEX idx_test_attempts_started (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 6. Attempt Answers Table (Stores MCQ choices & Written responses + Grading)
CREATE TABLE IF NOT EXISTS test_attempt_answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id INT NOT NULL,
    question_id INT NOT NULL,
    section_id INT NOT NULL,
    question_type ENUM('mcq', 'written') NOT NULL,
    selected_option_id INT DEFAULT NULL,
    written_answer LONGTEXT DEFAULT NULL,
    is_marked_for_review TINYINT(1) NOT NULL DEFAULT 0,
    is_correct TINYINT(1) DEFAULT NULL,
    max_marks DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    marks_awarded DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    evaluator_comment TEXT DEFAULT NULL,
    is_evaluated TINYINT(1) NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_test_answers_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE,
    CONSTRAINT fk_test_answers_question FOREIGN KEY (question_id) REFERENCES test_questions(id) ON DELETE CASCADE,
    UNIQUE KEY uq_attempt_question (attempt_id, question_id),
    INDEX idx_test_answers_attempt (attempt_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 7. Attempt Overrides Table (Manager-Granted Extra Attempts / Retakes)
CREATE TABLE IF NOT EXISTS test_attempt_overrides (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paper_id INT NOT NULL,
    participant_type ENUM('crm_user', 'candidate') NOT NULL,
    crm_user_id VARCHAR(100) DEFAULT NULL,
    participant_email VARCHAR(150) DEFAULT NULL,
    participant_phone VARCHAR(50) DEFAULT NULL,
    extra_attempts INT NOT NULL DEFAULT 1,
    reason VARCHAR(255) DEFAULT NULL,
    granted_by VARCHAR(100) DEFAULT NULL,
    granted_by_name VARCHAR(150) DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_test_override_paper FOREIGN KEY (paper_id) REFERENCES test_papers(id) ON DELETE CASCADE,
    INDEX idx_test_override_crm (paper_id, crm_user_id),
    INDEX idx_test_override_phone (paper_id, participant_phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
