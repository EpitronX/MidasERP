# PowerShell Script: ACK COORD1 Monitor
#
# Watches docs/phase1-coord-log.md for ACK COORD1 entries
# Rate limited to 10 checks per minute (6 seconds per check)
# Logs matches to docs/ack-log.txt

# Configuration
$logFile = "docs/phase1-coord-log.md"
$ackLogFile = "docs/ack-log.txt"
$checkInterval = 6000  # milliseconds (6 seconds for 10 checks/min)
$pattern = "ACK COORD1"

# Create log directory if it doesn't exist
$logDir = Split-Path $logFile -Parent
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

# Create ack log directory if it doesn't exist
$ackLogDir = Split-Path $ackLogFile -Parent
if (-not (Test-Path $ackLogDir)) {
    New-Item -ItemType Directory -Path $ackLogDir -Force | Out-Null
}

# Initialize file position
$filePosition = 0

# Function to log ACK entries
function Write-AckLog {
    param(
        [string]$Message,
        [datetime]$Timestamp = (Get-Date)
    )
    
    $logEntry = "[$($Timestamp.ToString('yyyy-MM-dd HH:mm:ss'))] $Message"
    Add-Content -Path $ackLogFile -Value $logEntry
    Write-Host $logEntry
}

# Main monitoring loop
Write-AckLog "Starting ACK COORD1 monitoring..."
Write-AckLog "Watching file: $logFile"
Write-AckLog "Rate limit: 10 checks per minute"

try {
    while ($true) {
        try {
            # Check if log file exists
            if (-not (Test-Path $logFile)) {
                Write-AckLog "Log file not found: $logFile"
                Start-Sleep -Milliseconds $checkInterval
                continue
            }
            
            # Get file content from current position
            $content = Get-Content -Path $logFile -Raw
            
            if ($content) {
                # Find new lines since last check
                $lines = $content -split [System.Environment]::NewLine
                
                foreach ($line in $lines) {
                    if ($line -match $pattern) {
                        Write-AckLog "Found: $line"
                    }
                }
            }
            
            # Reset position to end of file for next check
            $filePosition = (Get-Item $logFile).Length
        }
        catch {
            Write-AckLog "Error during monitoring: $($_.Exception.Message)"
        }
        
        # Rate limiting sleep
        Start-Sleep -Milliseconds $checkInterval
    }
}
catch {
    Write-AckLog "Critical error: $($_.Exception.Message)"
    Write-AckLog "Monitoring stopped. Restart the script to resume."
}
