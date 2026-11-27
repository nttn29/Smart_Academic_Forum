USE SmartAcademicForumDB;
GO

CREATE OR ALTER PROCEDURE dbo.sp_UpdateStudentProfile
    @student_id VARCHAR(50),
    @full_name NVARCHAR(100),
    @faculty NVARCHAR(150),
    @cohort NVARCHAR(50),
    @avatar_url NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.students WHERE student_id = @student_id)
    BEGIN
        RAISERROR(N'Không tìm thấy sinh viên với MSSV: %s', 16, 1, @student_id);
        RETURN;
    END;

    UPDATE dbo.students
    SET full_name = @full_name,
        faculty = @faculty,
        cohort = @cohort,
        avatar_url = COALESCE(@avatar_url, avatar_url)
    WHERE student_id = @student_id;

    SELECT student_id, full_name, faculty, cohort, email, avatar_url
    FROM dbo.students
    WHERE student_id = @student_id;
END;
GO
