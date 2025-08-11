#!/bin/bash

# Vue Kanban Deployment Script
# This script handles the complete deployment process for the Vue Kanban application

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="vue-kanban"
DOCKER_IMAGE="vue-kanban:latest"
COMPOSE_FILE="docker-compose.prod.yml"
BACKUP_DIR="./backups"
LOG_FILE="./logs/deploy.log"

# Functions
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

log_success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] ✅ $1${NC}" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] ⚠️  $1${NC}" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ❌ $1${NC}" | tee -a "$LOG_FILE"
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."

    # Check if Docker is installed and running
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        exit 1
    fi

    if ! docker info &> /dev/null; then
        log_error "Docker is not running"
        exit 1
    fi

    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed"
        exit 1
    fi

    # Check if required files exist
    if [[ ! -f "$COMPOSE_FILE" ]]; then
        log_error "Docker Compose file not found: $COMPOSE_FILE"
        exit 1
    fi

    if [[ ! -f ".env.production" ]]; then
        log_error "Production environment file not found: .env.production"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

# Create necessary directories
setup_directories() {
    log "Setting up directories..."

    mkdir -p logs
    mkdir -p "$BACKUP_DIR"
    mkdir -p ssl
    mkdir -p nginx/conf.d
    mkdir -p monitoring

    log_success "Directories created"
}

# Backup current deployment
backup_current() {
    log "Creating backup of current deployment..."

    BACKUP_NAME="backup-$(date +'%Y%m%d-%H%M%S')"
    BACKUP_PATH="$BACKUP_DIR/$BACKUP_NAME"

    mkdir -p "$BACKUP_PATH"

    # Backup environment files
    if [[ -f ".env.production" ]]; then
        cp .env.production "$BACKUP_PATH/"
    fi

    # Backup Docker volumes (if any)
    if docker volume ls | grep -q "${APP_NAME}_"*; then
        log "Backing up Docker volumes..."
        docker run --rm -v "${APP_NAME}_redis-data:/data" -v "$PWD/$BACKUP_PATH:/backup" alpine tar czf /backup/redis-data.tar.gz -C /data .
    fi

    log_success "Backup created: $BACKUP_PATH"
}

# Build Docker images
build_images() {
    log "Building Docker images..."

    # Build the main application image
    docker build -t "$DOCKER_IMAGE" .

    # Tag with timestamp for versioning
    TIMESTAMP=$(date +'%Y%m%d-%H%M%S')
    docker tag "$DOCKER_IMAGE" "${DOCKER_IMAGE%:*}:$TIMESTAMP"

    log_success "Docker images built successfully"
}

# Deploy application
deploy() {
    log "Deploying application..."

    # Stop existing containers
    log "Stopping existing containers..."
    docker-compose -f "$COMPOSE_FILE" down --remove-orphans

    # Start new containers
    log "Starting new containers..."
    docker-compose -f "$COMPOSE_FILE" up -d

    # Wait for services to be healthy
    log "Waiting for services to be healthy..."
    sleep 30

    # Check service health
    check_health

    log_success "Application deployed successfully"
}

# Check application health
check_health() {
    log "Checking application health..."

    # Check if containers are running
    if ! docker-compose -f "$COMPOSE_FILE" ps | grep -q "Up"; then
        log_error "Some containers are not running"
        docker-compose -f "$COMPOSE_FILE" logs
        exit 1
    fi

    # Check application endpoint
    MAX_RETRIES=30
    RETRY_COUNT=0

    while [[ $RETRY_COUNT -lt $MAX_RETRIES ]]; do
        if curl -f http://localhost:3001/health &> /dev/null; then
            log_success "Application is healthy"
            return 0
        fi

        log "Waiting for application to be ready... ($((RETRY_COUNT + 1))/$MAX_RETRIES)"
        sleep 10
        ((RETRY_COUNT++))
    done

    log_error "Application health check failed"
    docker-compose -f "$COMPOSE_FILE" logs vue-kanban
    exit 1
}

# Cleanup old images
cleanup() {
    log "Cleaning up old Docker images..."

    # Remove dangling images
    docker image prune -f

    # Keep only the last 5 tagged versions
    docker images "${DOCKER_IMAGE%:*}" --format "table {{.Tag}}\t{{.ID}}" | \
        tail -n +2 | sort -r | tail -n +6 | awk '{print $2}' | \
        xargs -r docker rmi

    log_success "Cleanup completed"
}

# Show deployment status
show_status() {
    log "Deployment Status:"
    echo ""
    docker-compose -f "$COMPOSE_FILE" ps
    echo ""
    log "Application URL: http://localhost:3001"
    log "Health Check: http://localhost:3001/health"
    log "Cache Stats: http://localhost:3001/api/cache/stats"
}

# Rollback to previous version
rollback() {
    log_warning "Rolling back to previous version..."

    # Find the most recent backup
    LATEST_BACKUP=$(ls -t "$BACKUP_DIR" | head -n 1)

    if [[ -z "$LATEST_BACKUP" ]]; then
        log_error "No backup found for rollback"
        exit 1
    fi

    log "Using backup: $LATEST_BACKUP"

    # Stop current deployment
    docker-compose -f "$COMPOSE_FILE" down

    # Restore backup
    if [[ -f "$BACKUP_DIR/$LATEST_BACKUP/.env.production" ]]; then
        cp "$BACKUP_DIR/$LATEST_BACKUP/.env.production" .
    fi

    # Restore volumes if they exist
    if [[ -f "$BACKUP_DIR/$LATEST_BACKUP/redis-data.tar.gz" ]]; then
        docker run --rm -v "${APP_NAME}_redis-data:/data" -v "$PWD/$BACKUP_DIR/$LATEST_BACKUP:/backup" alpine tar xzf /backup/redis-data.tar.gz -C /data
    fi

    # Start with previous configuration
    docker-compose -f "$COMPOSE_FILE" up -d

    log_success "Rollback completed"
}

# Main deployment function
main() {
    case "${1:-deploy}" in
        "deploy")
            log "Starting deployment process..."
            check_prerequisites
            setup_directories
            backup_current
            build_images
            deploy
            cleanup
            show_status
            log_success "Deployment completed successfully!"
            ;;
        "rollback")
            rollback
            ;;
        "status")
            show_status
            ;;
        "health")
            check_health
            ;;
        "logs")
            docker-compose -f "$COMPOSE_FILE" logs -f "${2:-vue-kanban}"
            ;;
        "stop")
            log "Stopping application..."
            docker-compose -f "$COMPOSE_FILE" down
            log_success "Application stopped"
            ;;
        "restart")
            log "Restarting application..."
            docker-compose -f "$COMPOSE_FILE" restart
            check_health
            log_success "Application restarted"
            ;;
        *)
            echo "Usage: $0 {deploy|rollback|status|health|logs|stop|restart}"
            echo ""
            echo "Commands:"
            echo "  deploy   - Deploy the application (default)"
            echo "  rollback - Rollback to previous version"
            echo "  status   - Show deployment status"
            echo "  health   - Check application health"
            echo "  logs     - Show application logs"
            echo "  stop     - Stop the application"
            echo "  restart  - Restart the application"
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"
