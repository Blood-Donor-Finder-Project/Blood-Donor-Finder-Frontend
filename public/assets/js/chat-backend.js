// Connects the donor dashboard chat to the real backend.
(() => {
  const session = JSON.parse(localStorage.getItem('bloodlink_session') || sessionStorage.getItem('bloodlink_session') || 'null');
  let requests = [];

  async function api(url, method = 'GET', body) {
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${session?.token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || 'The request failed.');
    return result;
  }

  const toMessage = (m) => ({ id: m.id, senderId: m.sender_id, body: m.message_text, createdAt: m.created_at });
  const getMessages = async (id) => (await api(`/api/contact-requests/${id}/messages`)).messages.map(toMessage);
  const unavailable = async () => { throw new Error('This action is not available.'); };

  window.BLOODLINK_CHAT_BACKEND = {
    async loadCurrentUser() { return session.user; },

    async loadConversations() {
      const result = await api('/api/contact-requests/received');
      requests = result.contact_requests.filter((r) => r.status !== 'rejected');
      return requests.map((r) => ({
        id: r.contact_request_id,
        participant: {
          name: r.status === 'pending' ? `${r.requester_name} (new request)` : r.requester_name,
          role: 'Requester',
          bloodGroup: r.requester_blood_group,
          email: r.requester_email
        },
        lastMessage: { body: r.status === 'pending' ? 'Click to accept' : 'Open chat' },
        unreadCount: 0
      }));
    },

    async loadMessages(id) {
      const request = requests.find((r) => String(r.contact_request_id) === String(id));
      if (request?.status === 'pending') {
        // Show an Accept button above the message box.
        setTimeout(() => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = 'Accept request';
          button.className = 'rounded-lg bg-rose-700 px-4 py-2 font-bold text-white';
          button.onclick = async () => {
            try {
              await api(`/api/contact-requests/${id}/respond`, 'PATCH', { status: 'accepted' });
              location.reload();
            } catch (error) {
              button.textContent = error.message;
            }
          };
          document.getElementById('chatFeedback').replaceChildren(button);
        });
        return [];
      }
      return getMessages(id);
    },

    async sendMessage(id, body) {
      const result = await api(`/api/contact-requests/${id}/messages`, 'POST', { message_text: body });
      return toMessage(result.sent_message);
    },

    // Checks for new messages every 3 seconds.
    subscribeToMessages(id, callback) {
      const timer = setInterval(async () => {
        try { (await getMessages(id)).forEach(callback); } catch (error) { console.error(error); }
      }, 3000);
      return () => clearInterval(timer);
    },

    createConversation: unavailable,
    clearConversation: unavailable,
    deleteAllConversations: unavailable
  };
})();
