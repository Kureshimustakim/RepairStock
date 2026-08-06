const localtunnel = require('localtunnel');
const fs = require('fs');
const path = require('path');

(async () => {
    try {
        console.log('🚀 Initializing Public Tunnels...');

        // 1. Expose Backend (Port 8000)
        const backendTunnel = await localtunnel({ port: 8000 });
        console.log(`✅ Backend exposed at: ${backendTunnel.url}`);

        // 2. Expose Frontend (Port 3000)
        const frontendTunnel = await localtunnel({ port: 3000 });
        console.log(`✅ Frontend exposed at: ${frontendTunnel.url}`);

        // 3. Generate Magic Link
        const magicLink = `${frontendTunnel.url}/?api=${backendTunnel.url}`;

        const message = `
==================================================
🎉 PUBLIC ACCESS LINK GENERATED
--------------------------------------------------
Share this link to access from outside networks:

👉 ${magicLink}

--------------------------------------------------
Backend: ${backendTunnel.url}
Frontend: ${frontendTunnel.url}
==================================================
`;

        console.log(message);
        fs.writeFileSync(path.join(__dirname, 'public_access.txt'), magicLink);

        backendTunnel.on('close', () => {
            console.log('⚠️ Backend tunnel closed');
        });

        frontendTunnel.on('close', () => {
            console.log('⚠️ Frontend tunnel closed');
        });

        // Keep alive
        setInterval(() => { }, 1000);

    } catch (err) {
        console.error('❌ Failed to start tunnels:', err);
    }
})();
