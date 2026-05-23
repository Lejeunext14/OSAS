#!/bin/bash
# OMSCSync Development Server

PORT=${1:-8000}
echo "🚀 Starting OMSCSync dev server..."
echo "📍 Open: http://localhost:$PORT"
echo "🔐 Login with:"
echo "   Student:  ST903ABC123 / password123"
echo "   Org:      ORG777SYNC / password456"
echo "   Admin:    ADM555SUPV / password789"
echo ""
echo "Press Ctrl+C to stop"
echo ""

cd "$(dirname "$0")"
python3 -m http.server $PORT --bind 127.0.0.1
