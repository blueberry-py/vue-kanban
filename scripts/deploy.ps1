# Vue Kanban Deployment Script for Windows PowerShell
# This script handles the complete deployment process for the Vue Kanban application on Windows

param(
    [Parameter(Position=0)]
    [ValidateSet("deploy", "rollback", "status", "health", "logs", "stop", "restart")]
    [string]$Action = "deploy",

    [Parameter(Position=1)]
    [string]$Service = "vue-kanban"
)

# Configuration
$AppName = "vue-kanban"
$DockerImage = "vue-kanban:latest"
$ComposeFile = "docker-compose.prod.yml"
$BackupDir = "./backups"
$LogFile = "./logs/deploy.log"

# Ensure logs directory exists
if (!(Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" -Force | Out-Null
}

# Logging functions
function Write-Log {
    param([string]$Message, [string]$Level = "INFO")
    $Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $LogMessage = "[$Timestamp] [$Level] $Message"

    switch ($Level) {
        "SUCCESS" { Write-Host $LogMessage -ForegroundColor Green }
        "WARNING" { Write-Host $LogMessage -ForegroundColor Yellow }
        "ERROR" { Write-Host $LogMessage -ForegroundColor Red }
        default { Write-Host $LogMessage -ForegroundColor Blue }
    }

    Add-Content -Path $LogFile -Value $LogMessage
}

function Write-Success {
    param([string]$Message)
    Write-Log "✅ $Message" "SUCCESS"
}

function Write-Warning {
    param([string]$Message)
    Write-Log "⚠️ $Message" "WARNING"
}

function Write-Error {
    param([string]$Message)
    Write-Log "❌ $Message" "ERROR"
}

# Check prerequisites
function Test-Prerequisites {
    Write-Log "Checking prerequisites..."

    # Check if Docker is installed
    try {
        $dockerVersion = docker --version
        Write-Log "Docker found: $dockerVersion"
    }
    catch {
        Write-Error "Docker is not installed or not in PATH"
        exit 1
    }

    # Check if Docker is running
    try {
        docker info | Out-Null
        Write-Log "Docker is running"
    }
    catch {
        Write-Error "Docker is not running. Please start Docker Desktop."
        exit 1
    }

    # Check if Docker Compose is available
    try {
        docker-compose --version | Out-Null
        Write-Log "Docker Compose is available"
    }
    catch {
        Write-Error "Docker Compose is not available"
        exit 1
    }

    # Check required files
    if (!(Test-Path $ComposeFile)) {
        Write-Error "Docker Compose file not found: $ComposeFile"
        exit 1
    }

    if (!(Test-Path ".env.production")) {
        Write-Error "Production environment file not found: .env.production"
        exit 1
    }

    Write-Success "Prerequisites check passed"
}

# Setup directories
function Initialize-Directories {
    Write-Log "Setting up directories..."

    $directories = @("logs", $BackupDir, "ssl", "nginx/conf.d", "monitoring")

    foreach ($dir in $directories) {
        if (!(Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
            Write-Log "Created directory: $dir"
        }
    }

    Write-Success "Directories setup completed"
}

# Backup current deployment
function Backup-Current {
    Write-Log "Creating backup of current deployment..."

    $BackupName = "backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    $BackupPath = Join-Path $BackupDir $BackupName

    New-Item -ItemType Directory -Path $BackupPath -Force | Out-Null

    # Backup environment files
    if (Test-Path ".env.production") {
        Copy-Item ".env.production" $BackupPath
        Write-Log "Backed up .env.production"
    }

    # Backup Docker volumes (if any)
    try {
        $volumes = docker volume ls --format "{{.Name}}" | Where-Object { $_ -like "*$AppName*" }
        if ($volumes) {
            Write-Log "Backing up Docker volumes..."
            foreach ($volume in $volumes) {
                $backupFile = Join-Path $BackupPath "$volume.tar.gz"
                docker run --rm -v "${volume}:/data" -v "${PWD}/${BackupPath}:/backup" alpine tar czf "/backup/$volume.tar.gz" -C /data .
            }
        }
    }
    catch {
        Write-Warning "Could not backup Docker volumes: $($_.Exception.Message)"
    }

    Write-Success "Backup created: $BackupPath"
    return $BackupPath
}

# Build Docker images
function Build-Images {
    Write-Log "Building Docker images..."

    try {
        # Build the main application image
        docker build -t $DockerImage .

        # Tag with timestamp for versioning
        $Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
        $TimestampTag = $DockerImage.Replace(":latest", ":$Timestamp")
        docker tag $DockerImage $TimestampTag

        Write-Success "Docker images built successfully"
    }
    catch {
        Write-Error "Failed to build Docker images: $($_.Exception.Message)"
        exit 1
    }
}

# Deploy application
function Deploy-Application {
    Write-Log "Deploying application..."

    try {
        # Stop existing containers
        Write-Log "Stopping existing containers..."
        docker-compose -f $ComposeFile down --remove-orphans

        # Start new containers
        Write-Log "Starting new containers..."
        docker-compose -f $ComposeFile up -d

        # Wait for services to be ready
        Write-Log "Waiting for services to be ready..."
        Start-Sleep -Seconds 30

        # Check service health
        Test-Health

        Write-Success "Application deployed successfully"
    }
    catch {
        Write-Error "Failed to deploy application: $($_.Exception.Message)"
        Show-Logs
        exit 1
    }
}

# Check application health
function Test-Health {
    Write-Log "Checking application health..."

    # Check if containers are running
    $runningContainers = docker-compose -f $ComposeFile ps --services --filter "status=running"
    if (!$runningContainers) {
        Write-Error "No containers are running"
        Show-Logs
        exit 1
    }

    # Check application endpoint
    $MaxRetries = 30
    $RetryCount = 0

    while ($RetryCount -lt $MaxRetries) {
        try {
            $response = Invoke-WebRequest -Uri "http://localhost:3001/health" -TimeoutSec 5 -UseBasicParsing
            if ($response.StatusCode -eq 200) {
                Write-Success "Application is healthy"
                return
            }
        }
        catch {
            # Continue retrying
        }

        $RetryCount++
        Write-Log "Waiting for application to be ready... ($RetryCount/$MaxRetries)"
        Start-Sleep -Seconds 10
    }

    Write-Error "Application health check failed"
    Show-Logs
    exit 1
}

# Cleanup old images
function Remove-OldImages {
    Write-Log "Cleaning up old Docker images..."

    try {
        # Remove dangling images
        docker image prune -f

        # Keep only the last 5 tagged versions
        $imageBase = $DockerImage.Split(':')[0]
        $images = docker images $imageBase --format "{{.Tag}} {{.ID}}" |
                  Where-Object { $_ -notmatch "latest" } |
                  Sort-Object |
                  Select-Object -Skip 5

        foreach ($image in $images) {
            $imageId = $image.Split(' ')[1]
            docker rmi $imageId -f
        }

        Write-Success "Cleanup completed"
    }
    catch {
        Write-Warning "Cleanup encountered issues: $($_.Exception.Message)"
    }
}

# Show deployment status
function Show-Status {
    Write-Log "Deployment Status:"
    Write-Host ""
    docker-compose -f $ComposeFile ps
    Write-Host ""
    Write-Log "Application URL: http://localhost:3001"
    Write-Log "Health Check: http://localhost:3001/health"
    Write-Log "Cache Stats: http://localhost:3001/api/cache/stats"
}

# Show logs
function Show-Logs {
    param([string]$ServiceName = $Service)
    Write-Log "Showing logs for service: $ServiceName"
    docker-compose -f $ComposeFile logs --tail=50 $ServiceName
}

# Rollback to previous version
function Invoke-Rollback {
    Write-Warning "Rolling back to previous version..."

    # Find the most recent backup
    $backups = Get-ChildItem $BackupDir | Sort-Object CreationTime -Descending
    if ($backups.Count -eq 0) {
        Write-Error "No backup found for rollback"
        exit 1
    }

    $latestBackup = $backups[0]
    Write-Log "Using backup: $($latestBackup.Name)"

    try {
        # Stop current deployment
        docker-compose -f $ComposeFile down

        # Restore backup
        $backupEnvFile = Join-Path $latestBackup.FullName ".env.production"
        if (Test-Path $backupEnvFile) {
            Copy-Item $backupEnvFile "."
            Write-Log "Restored .env.production"
        }

        # Restore volumes if they exist
        $volumeBackups = Get-ChildItem $latestBackup.FullName -Filter "*.tar.gz"
        foreach ($volumeBackup in $volumeBackups) {
            $volumeName = $volumeBackup.BaseName.Replace(".tar", "")
            docker run --rm -v "${volumeName}:/data" -v "${latestBackup.FullName}:/backup" alpine tar xzf "/backup/$($volumeBackup.Name)" -C /data
            Write-Log "Restored volume: $volumeName"
        }

        # Start with previous configuration
        docker-compose -f $ComposeFile up -d

        Write-Success "Rollback completed"
    }
    catch {
        Write-Error "Rollback failed: $($_.Exception.Message)"
        exit 1
    }
}

# Stop application
function Stop-Application {
    Write-Log "Stopping application..."
    docker-compose -f $ComposeFile down
    Write-Success "Application stopped"
}

# Restart application
function Restart-Application {
    Write-Log "Restarting application..."
    docker-compose -f $ComposeFile restart
    Test-Health
    Write-Success "Application restarted"
}

# Main execution
function Main {
    Write-Log "Vue Kanban Deployment Script - Action: $Action"

    switch ($Action) {
        "deploy" {
            Write-Log "Starting deployment process..."
            Test-Prerequisites
            Initialize-Directories
            Backup-Current
            Build-Images
            Deploy-Application
            Remove-OldImages
            Show-Status
            Write-Success "Deployment completed successfully!"
        }
        "rollback" {
            Invoke-Rollback
        }
        "status" {
            Show-Status
        }
        "health" {
            Test-Health
        }
        "logs" {
            Show-Logs $Service
        }
        "stop" {
            Stop-Application
        }
        "restart" {
            Restart-Application
        }
        default {
            Write-Host "Usage: .\deploy.ps1 [deploy|rollback|status|health|logs|stop|restart] [service]"
            Write-Host ""
            Write-Host "Commands:"
            Write-Host "  deploy   - Deploy the application (default)"
            Write-Host "  rollback - Rollback to previous version"
            Write-Host "  status   - Show deployment status"
            Write-Host "  health   - Check application health"
            Write-Host "  logs     - Show application logs"
            Write-Host "  stop     - Stop the application"
            Write-Host "  restart  - Restart the application"
            exit 1
        }
    }
}

# Execute main function
try {
    Main
}
catch {
    Write-Error "Script execution failed: $($_.Exception.Message)"
    exit 1
}
