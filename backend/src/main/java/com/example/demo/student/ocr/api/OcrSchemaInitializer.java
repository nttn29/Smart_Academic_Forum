package com.example.demo.student.ocr.api;

import java.sql.Connection;
import java.sql.Statement;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Đảm bảo các cột văn bản/JSON/ảnh trong bảng dbo.ocr_scans của SQL Server là NVARCHAR(MAX)
 * để tránh lỗi "String or binary data would be truncated" từ schema cũ.
 */
@Component
public class OcrSchemaInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(OcrSchemaInitializer.class);
    private final DataSource dataSource;

    public OcrSchemaInitializer(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        try (Connection connection = dataSource.getConnection()) {
            String product = connection.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase().contains("microsoft sql server")) {
                return;
            }
            String[] statements = {
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'image_url') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'image_url') <> -1 ALTER TABLE dbo.ocr_scans ALTER COLUMN image_url NVARCHAR(MAX) NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'search_results_json') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'search_results_json') <> -1 ALTER TABLE dbo.ocr_scans ALTER COLUMN search_results_json NVARCHAR(MAX) NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'extracted_text') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'extracted_text') <> -1 ALTER TABLE dbo.ocr_scans ALTER COLUMN extracted_text NVARCHAR(MAX) NOT NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'corrected_text') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'corrected_text') <> -1 ALTER TABLE dbo.ocr_scans ALTER COLUMN corrected_text NVARCHAR(MAX) NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'title') IS NOT NULL ALTER TABLE dbo.ocr_scans ALTER COLUMN title NVARCHAR(255) NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'file_name') IS NOT NULL ALTER TABLE dbo.ocr_scans ALTER COLUMN file_name NVARCHAR(255) NOT NULL",
                    "IF OBJECT_ID('dbo.ocr_scans', 'U') IS NOT NULL AND COL_LENGTH('dbo.ocr_scans', 'keywords') IS NOT NULL ALTER TABLE dbo.ocr_scans ALTER COLUMN keywords NVARCHAR(255) NULL"
            };
            try (Statement statement = connection.createStatement()) {
                for (String sql : statements) {
                    try {
                        statement.execute(sql);
                    } catch (Exception columnError) {
                        log.debug("Skipped OCR column adjustment: {}", columnError.getMessage());
                    }
                }
            }
        } catch (Exception error) {
            log.warn("Could not verify dbo.ocr_scans column types at startup: {}", error.getMessage());
        }
    }
}
