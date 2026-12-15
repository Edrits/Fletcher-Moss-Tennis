const API_URL = '/api/noticeboard';

        // Load and display notice with spinner fallback
        async function loadNotice() {
            const display = document.getElementById('noticeDisplay');
            
            display.classList.remove('notice-empty');

            try {
                const response = await fetch(API_URL);

                if (response.ok) {
                    const data = await response.json();
                    const notice = data.message || '';
                    document.getElementById('stamp').textContent = Date.parse(data.updated)
                      ? 'Club update · ' + new Date(data.updated).toLocaleDateString('en-GB',{timeZone:'Europe/London',dateStyle:'long'}) : '';

                    if (notice.trim()) {
                        display.textContent = notice;
                        display.classList.remove('notice-empty');
                    } else {
                        display.textContent = 'No current updates.';
                        display.classList.add('notice-empty');
                    }
                } else {
                    display.textContent = 'Unable to load notices. Please check WhatsApp.';
                    display.classList.add('notice-empty');
                }
            } catch (error) {
                console.error('Error loading notice:', error);
                display.textContent = 'Unable to load notices. Please check WhatsApp.';
                display.classList.add('notice-empty');
            }
        }

        // Toggle admin panel. Opening it asks for the admin password first, through the
        // sign-in box every page shares (admin-unlock.js).
        async function toggleAdmin() {
            const panel = document.getElementById('adminPanel');
            const textarea = document.getElementById('noticeText');
            const isOpening = !panel.classList.contains('active');

            if (isOpening && !(await FMSTAdmin.signIn())) return;
            panel.classList.toggle('active');

            if (isOpening) {
                try {
                    const response = await fetch(API_URL);
                    if (response.ok) {
                        const data = await response.json();
                        textarea.value = data.message || '';
                    } else {
                        textarea.value = '';
                    }
                } catch (error) {
                    textarea.value = '';
                }
            }
        }

        FMSTAdmin.onChange(on => { if (!on) document.getElementById('adminPanel').classList.remove('active'); });

        // Save notice via secure function
        async function saveNotice() {
            const text = document.getElementById('noticeText').value;

            try {
                const { ok, status, data: result } = await FMSTAdmin.post(API_URL, { message: text });
                if (status === 0 || status === 401 || status === 429) return;

                if (ok && result.success) {
                    await loadNotice();
                    toggleAdmin();
                    alert('Noticeboard updated successfully');
                } else {
                    alert(result.error || 'Failed to save');
                }
            } catch (error) {
                console.error('Error saving notice:', error);
                alert('Error saving notice. Please try again.');
            }
        }
loadNotice();
