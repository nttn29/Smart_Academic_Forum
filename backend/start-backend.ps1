
# Load settings from the workspace .env when the process has no override.
$dotenvPath = Join-Path $PSScriptRoot '..\.env'
if (Test-Path -LiteralPath $dotenvPath) {
    foreach ($line in Get-Content -LiteralPath $dotenvPath) {
        if ($line -match '^(DB_URL|DB_USERNAME|DB_PASSWORD|CHAT_JWT_SECRET|AUTH_PUBLIC_URL|AUTH_REQUIRE_HTTPS|CHAT_ALLOWED_ORIGINS|SPRING_PROFILES_ACTIVE|SMTP_[A-Z_]+|GEMINI_[A-Z_]+|RESOURCE_CONVERTER_PATH)=(.*)$') {
            $name = $Matches[1]
            $value = $Matches[2].Trim([char[]]@('"', "'"))
            if ($name -eq 'DB_URL') {
                $value = $value -replace '^jdbc:sqlserver://host\.docker\.internal(?=[:;])', 'jdbc:sqlserver://127.0.0.1'
            }
            if (-not [Environment]::GetEnvironmentVariable($name, 'Process')) {
                if (-not [string]::IsNullOrWhiteSpace($value)) {
                    [Environment]::SetEnvironmentVariable($name, $value, 'Process')
                }
            }
        }
    }
}

# Doc thong tin SQL Server da luu
$path = Join-Path $env:APPDATA "SmartAcademicForum\sql-credential.xml"
if ([Text.Encoding]::UTF8.GetByteCount([string]$env:CHAT_JWT_SECRET) -lt 32) {
    throw "CHAT_JWT_SECRET must contain at least 32 UTF-8 bytes."
}
if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) {
    throw "Port 8080 is already in use. Stop the existing backend or free the port before starting."
}

# An encrypted Windows credential is optional when .env already supplies SQL credentials.
if (Test-Path -LiteralPath $path) {
    $credential = Import-Clixml $path
    if (-not $env:DB_USERNAME) { $env:DB_USERNAME = $credential.UserName }
    if (-not $env:DB_PASSWORD) { $env:DB_PASSWORD = $credential.GetNetworkCredential().Password }
}
if (-not $env:DB_PASSWORD) { throw 'Set DB_PASSWORD in .env or configure sql-credential.xml.' }

# Gmail/Google Workspace SMTP. An optional DPAPI credential file keeps the
# app password out of source control and out of persistent plaintext env vars.
foreach ($name in @('SMTP_HOST', 'SMTP_PORT', 'SMTP_USERNAME', 'SMTP_FROM')) {
    if (-not [Environment]::GetEnvironmentVariable($name, 'Process')) {
        $savedValue = [Environment]::GetEnvironmentVariable($name, 'User')
        if ($savedValue) { [Environment]::SetEnvironmentVariable($name, $savedValue, 'Process') }
    }
}
if (-not $env:SMTP_HOST) { $env:SMTP_HOST = 'smtp.gmail.com' }
if (-not $env:SMTP_PORT) { $env:SMTP_PORT = '587' }
$smtpPasswordLoaded = $false
$smtpPath = Join-Path $env:APPDATA 'SmartAcademicForum\smtp-credential.xml'
if (Test-Path -LiteralPath $smtpPath) {
    $smtpCredential = Import-Clixml $smtpPath
    if (-not $env:SMTP_USERNAME) { $env:SMTP_USERNAME = $smtpCredential.UserName }
    if (-not $env:SMTP_PASSWORD) {
        $env:SMTP_PASSWORD = $smtpCredential.GetNetworkCredential().Password
        $smtpPasswordLoaded = $true
    }
}
if (-not $env:SMTP_FROM -and $env:SMTP_USERNAME) { $env:SMTP_FROM = $env:SMTP_USERNAME }
if (-not $env:SMTP_USERNAME -or -not $env:SMTP_PASSWORD) {
    Write-Warning 'SMTP credentials are missing; registration emails will not be sent. Configure SMTP_USERNAME/SMTP_PASSWORD or smtp-credential.xml.'
}

# Khong de Hibernate tu thay doi database
$env:JPA_DDL_AUTO = "none"

# Khoi dong Spring Boot
try { & "$PSScriptRoot\mvnw.cmd" spring-boot:run }
finally {
    Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue
    if ($smtpPasswordLoaded) { Remove-Item Env:SMTP_PASSWORD -ErrorAction SilentlyContinue }
}
