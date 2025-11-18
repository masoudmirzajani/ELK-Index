# Elasticsearch Log Correlator

This application fetches and displays correlated log data from an Elasticsearch instance. It includes a secure Node.js backend to handle the connection and a responsive React frontend to display the results.

## Project Structure

- `/public`: Contains all frontend React application files.
- `server.js`: The Node.js backend server. It connects to Elasticsearch, provides a data API, and serves the frontend.
- `package.json`: Project configuration and dependencies.

## How to Run the Application

This project is designed to be run as a single, unified application.

### Step 1: Configure Your Services

Open `server.js` and update the `CONFIG` section at the top of the file with your credentials:

- **Elasticsearch:** `host`, `username`, `password`, and `index`.
- **Microsoft Teams:** Your incoming webhook URL.

```javascript
const CONFIG = {
  PORT: 3000,
  ELASTICSEARCH: {
    host: 'http://localhost:9200', // <-- Your Elasticsearch host
    username: 'elastic',             // <-- Your Elasticsearch username
    password: 'changeme',            // <-- Your Elasticsearch password
    index: 'logs-*'                  // <-- Your log index pattern
  },
  TEAMS: {
    webhookUrl: 'https://your-webhook-url.webhook.office.com/....' // <-- Your Teams webhook URL
  }
};
```

### Step 2: Install Dependencies

Open your terminal in the project's root directory (where `server.js` is located) and run the following command:

```bash
npm install
```

### Step 3: Start the Application

Once the dependencies are installed, start the server:

```bash
npm start
```

This command will start the backend server. It will also serve the frontend application.

### Step 4: View in Your Browser

Open your web browser and navigate to:

[http://localhost:3000](http://localhost:3000)

The application should load and display the data fetched live from your Elasticsearch instance.
