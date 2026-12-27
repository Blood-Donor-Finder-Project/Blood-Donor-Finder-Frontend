(() => {
  'use strict';

  const config = window.BLOODLINK_CHAT_CONFIG || { DEMO_MODE: true, DEMO_REPLY_DELAY_MS: 1400 };
  const source = window.BLOODLINK_CHAT_DEMO_DATA;
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const listeners = new Map();
  let user = copy(source.currentUser);
  let conversations = copy(source.conversations);

  function backendMethod(name) {
    const adapter = window.BLOODLINK_CHAT_BACKEND;
    if (!adapter || typeof adapter[name] !== 'function') {
      throw new Error(`Backend chat adapter is not configured (${name}).`);
    }
    return adapter[name].bind(adapter);
  }

  const wait = (duration = 160) => new Promise((resolve) => window.setTimeout(resolve, duration));
  const findConversation = (id) => conversations.find((item) => String(item.id) === String(id));
  const latestMessage = (conversation) => conversation.messages.at(-1) || null;
  const summary = (conversation) => ({
    id: conversation.id,
    participant: copy(conversation.participant),
    lastMessage: latestMessage(conversation) ? copy(latestMessage(conversation)) : null,
    unreadCount: conversation.unreadCount
  });

  async function loadCurrentUser() {
    if (!config.DEMO_MODE) return backendMethod('loadCurrentUser')();
    await wait();
    return copy(user);
  }

  async function loadConversations() {
    if (!config.DEMO_MODE) return backendMethod('loadConversations')();
    await wait();
    return conversations.map(summary);
  }

  async function loadMessages(id) {
    if (!config.DEMO_MODE) return backendMethod('loadMessages')(id);
    await wait();
    const conversation = findConversation(id);
    if (!conversation) throw new Error('This conversation could not be found.');
    conversation.unreadCount = 0;
    return copy(conversation.messages);
  }

  async function createConversation(email) {
    if (!config.DEMO_MODE) return backendMethod('createConversation')(email);
    await wait();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Enter a donor email address.');
    const existing = conversations.find((item) => item.participant.email.toLowerCase() === cleanEmail);
    if (existing) return summary(existing);
    const localName = cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').trim();
    const name = localName.replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'New donor';
    const participant = {
      id: `demo-${Date.now()}`,
      email: cleanEmail,
      name,
      role: 'Donor',
      bloodGroup: 'Not shared',
      area: 'Location not shared',
      initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(),
      color: 'blue',
      online: false
    };
    const conversation = { id: `conversation-${Date.now()}`, participant, messages: [], unreadCount: 0 };
    conversations.unshift(conversation);
    return summary(conversation);
  }

  async function sendMessage(id, body) {
    if (!config.DEMO_MODE) return backendMethod('sendMessage')(id, body);
    const conversation = findConversation(id);
    const cleanBody = String(body || '').trim();
    if (!conversation || !cleanBody) throw new Error('Write a message to an open conversation.');
    const outgoing = { id: `message-${Date.now()}`, senderId: user.id, body: cleanBody, createdAt: new Date().toISOString() };
    conversation.messages.push(outgoing);
    notify(id, outgoing);
    window.setTimeout(() => {
      const reply = {
        id: `reply-${Date.now()}`,
        senderId: conversation.participant.id,
        body: 'Thanks for your message. This is a sample reply in the frontend demo.',
        createdAt: new Date().toISOString()
      };
      conversation.messages.push(reply);
      notify(id, reply);
    }, Number(config.DEMO_REPLY_DELAY_MS) || 1400);
    await wait();
    return copy(outgoing);
  }

  async function clearConversation(id) {
    if (!config.DEMO_MODE) return backendMethod('clearConversation')(id);
    const conversation = findConversation(id);
    if (!conversation) throw new Error('This conversation could not be found.');
    conversation.messages = [];
    conversation.unreadCount = 0;
    notify(id, { type: 'cleared' });
  }

  async function deleteAllConversations() {
    if (!config.DEMO_MODE) return backendMethod('deleteAllConversations')();
    conversations.forEach((conversation) => notify(conversation.id, { type: 'cleared' }));
    conversations = [];
  }

  function subscribeToMessages(id, callback) {
    if (!config.DEMO_MODE) return backendMethod('subscribeToMessages')(id, callback);
    const key = String(id);
    if (!listeners.has(key)) listeners.set(key, new Set());
    const group = listeners.get(key);
    group.add(callback);
    return () => group.delete(callback);
  }

  function notify(id, message) {
    listeners.get(String(id))?.forEach((callback) => callback(copy(message)));
  }

  window.ChatApi = Object.freeze({ loadCurrentUser, loadConversations, loadMessages, createConversation, sendMessage, clearConversation, deleteAllConversations, subscribeToMessages });
})();
