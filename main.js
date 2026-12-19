import { marked } from 'marked';
import hljs from 'highlight.js';
import 'highlight.js/styles/atom-one-dark.css';

marked.setOptions({
  highlight: function(code, lang) {
    const language = hljs.getLanguage(lang) ? lang : 'plaintext';
    return hljs.highlight(code, { language }).value;
  },
  langPrefix: 'hljs language-'
});

const chatBox = document.getElementById('messages');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');

let conversationHistory = [];

sendBtn.addEventListener("click", async () => {
  const message = chatInput.value.trim();
  if (message === '') return;

  chatInput.disabled = true;
  sendBtn.disabled = true;

  const userMsgDiv = document.createElement('div');
  userMsgDiv.textContent = message;
  userMsgDiv.className = 'user-message';
  chatBox.appendChild(userMsgDiv);

  chatInput.value = '';
  chatBox.scrollTop = chatBox.scrollHeight;

  conversationHistory.push({ role: 'user', content: message });

  if (conversationHistory.length > 10) {
    conversationHistory.shift();
  }

  const aiMsgDiv = document.createElement('div');
  aiMsgDiv.className = 'ai-message';
  aiMsgDiv.innerHTML = 'Echo is typing<span class="dots">...</span>';
  chatBox.appendChild(aiMsgDiv);
  chatBox.scrollTop = chatBox.scrollHeight;

  await getAIResponse(conversationHistory, aiMsgDiv);

  chatInput.disabled = false;
  sendBtn.disabled = false;
  chatInput.focus();
});

chatInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter" && !chatInput.disabled) {
    sendBtn.click();
  }
});

async function getAIResponse(history, aiMessageElement) {
  const url = '/api/chat';

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history })
    });

    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullReply = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const jsonStr = line.slice(6);
          if (jsonStr === '[DONE]') break;

          try {
            const data = JSON.parse(jsonStr);
            const newContent = data.choices[0]?.delta?.content || '';
            fullReply += newContent;

            aiMessageElement.innerHTML = marked.parse(fullReply);

            chatBox.scrollTop = chatBox.scrollHeight;
          } catch (e) {
            
          }
        }
      }
    }

    conversationHistory.push({ role: 'assistant', content: fullReply });

  } catch (error) {
    aiMessageElement.textContent = "Sorry, I encountered an error. Please try again.";
    console.error("API Error:", error);
  }
}
