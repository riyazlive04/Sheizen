# Shiezen AI Nutrition Assistant - Deployment Guide

## Prerequisites

1. **Google Cloud Setup**
   - Create a Google Cloud project
   - Enable the following APIs:
     - Google Sheets API
     - Google Drive API
     - Google Cloud Vision API
     - Google Cloud Text-to-Speech API
   - Create a Service Account and download the JSON key file
   - Share your Google Sheet with the service account email

2. **Twilio Setup**
   - Create a Twilio account
   - Get a WhatsApp-enabled phone number
   - Note your Account SID and Auth Token

3. **Anthropic Claude API**
   - Sign up for Anthropic API access
   - Get your API key

4. **Redis**
   - Redis instance (local or cloud)

## Local Development

### 1. Clone and Setup

```bash
git clone <repository-url>
cd Shiezen
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy service account JSON
cp /path/to/your/service-account.json ./service-account.json

# Copy environment file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

Required environment variables:

```env
# Server
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# Twilio
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# Google Cloud
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
GOOGLE_SHEET_ID=your_google_sheet_id
GOOGLE_DRIVE_FOLDER_ID=your_drive_folder_id

# Redis
REDIS_URL=redis://localhost:6379

# Anthropic Claude
CLAUDE_API_KEY=your_claude_api_key

# Admin
JWT_SECRET=your_random_secret_key
ADMIN_PASSWORD=your_admin_password

# Features
ENABLE_VISION_API=true
ENABLE_TTS=true
ENABLE_MOCK_TWILIO=false

# Delays (milliseconds)
MIN_REPLY_DELAY=120000
MAX_REPLY_DELAY=300000
```

### 3. Start Redis

```bash
# Using Docker
docker run -d -p 6379:6379 redis:7-alpine

# Or using docker-compose (from root)
docker-compose up redis -d
```

### 4. Initialize Google Sheets

The backend will automatically create the required sheets on first run:
- Clients
- Assessments
- DailyLogs
- Plans
- Messages
- Templates

### 5. Run Backend

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

### 6. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Create .env file (optional)
echo "VITE_API_URL=http://localhost:3000" > .env

# Run development server
npm run dev
```

The admin portal will be available at `http://localhost:5173`

## Docker Deployment

### Using Docker Compose (Recommended)

```bash
# From project root
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

### Manual Docker Build

```bash
# Build backend
cd backend
docker build -t shiezen-backend .

# Run with environment file
docker run -d \
  --name shiezen-backend \
  -p 3000:3000 \
  --env-file .env \
  -v $(pwd)/service-account.json:/app/service-account.json:ro \
  shiezen-backend
```

## Cloud Run Deployment (GCP)

### 1. Build and Push Image

```bash
cd backend

# Build for Cloud Run
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/shiezen-backend

# Or using Docker
docker build -t gcr.io/YOUR_PROJECT_ID/shiezen-backend .
docker push gcr.io/YOUR_PROJECT_ID/shiezen-backend
```

### 2. Deploy to Cloud Run

```bash
gcloud run deploy shiezen-backend \
  --image gcr.io/YOUR_PROJECT_ID/shiezen-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars REDIS_URL=redis://YOUR_REDIS_HOST:6379 \
  --set-secrets TWILIO_ACCOUNT_SID=twilio-sid:latest,TWILIO_AUTH_TOKEN=twilio-token:latest,CLAUDE_API_KEY=claude-key:latest \
  --memory 1Gi \
  --timeout 300
```

### 3. Configure Twilio Webhook

Once deployed, configure your Twilio WhatsApp webhook URL:

```
https://your-cloudrun-url.run.app/webhook/twilio
```

## Frontend Deployment

### Build for Production

```bash
cd frontend
npm run build
```

Deploy the `dist/` folder to:
- Netlify
- Vercel
- Firebase Hosting
- Any static hosting service

### Environment Variables for Production

Create `.env.production`:

```env
VITE_API_URL=https://your-backend-url.run.app
```

## Post-Deployment Checklist

- [ ] Backend is running and accessible
- [ ] Redis is connected
- [ ] Google Sheets initialized with correct tabs
- [ ] Google Drive folder structure created
- [ ] Twilio webhook configured
- [ ] Admin portal accessible
- [ ] Test Twilio webhook with a test message
- [ ] Verify BullMQ workers are processing jobs
- [ ] Check logs for errors

## Monitoring

### View Logs

```bash
# Docker Compose
docker-compose logs -f backend

# Cloud Run
gcloud run logs tail shiezen-backend --region us-central1
```

### Check Queue Status

Visit: `http://your-backend-url/api/reports/queue-stats`

### Health Check

Visit: `http://your-backend-url/health`

## Troubleshooting

### Issue: Twilio webhook returns 403

**Solution**: Check that webhook signature validation is working or temporarily disable in development

### Issue: Google API errors

**Solution**:
- Verify service account has correct permissions
- Ensure APIs are enabled in GCP
- Check that Sheet ID and Drive Folder ID are correct

### Issue: Jobs not processing

**Solution**:
- Check Redis connection
- Verify workers are running
- Check queue stats endpoint

### Issue: Vision API not detecting food

**Solution**:
- Ensure Vision API is enabled
- Check service account permissions
- Verify image URL is accessible

## Scaling Considerations

1. **Redis**: Use managed Redis (Redis Labs, Google Memorystore)
2. **Workers**: Run separate worker instances for high load
3. **Rate Limiting**: Implement rate limiting for Twilio webhooks
4. **Caching**: Add caching for frequently accessed data
5. **Database**: Consider migrating from Google Sheets to Firestore for larger scale

## Security Best Practices

1. Always use HTTPS in production
2. Store secrets in environment variables or secret managers
3. Rotate API keys regularly
4. Enable webhook signature validation
5. Use strong admin passwords
6. Implement rate limiting
7. Review and audit access logs regularly

## Backup Strategy

1. **Google Sheets**: Enable version history
2. **Google Drive**: Use Google Drive backup and sync
3. **Environment Variables**: Store securely in password manager
4. **Code**: Regular git commits and backups

## Support

For issues or questions:
- Check logs first
- Review this documentation
- Check GitHub issues
- Contact support team
