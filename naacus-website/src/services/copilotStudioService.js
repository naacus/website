/**
 * Microsoft Copilot Studio Direct Line API Service
 * 
 * This service handles communication with Microsoft Copilot Studio
 * via the Direct Line API protocol (Azure Bot Service)
 * 
 * Documentation:
 * - https://docs.microsoft.com/en-us/azure/bot-service/rest-api/bot-framework-rest-direct-line-3-0
 * - https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-connect-bot-to-custom-application
 */

import copilotStudioConfig, { validateConfig } from '../config/copilotStudioConfig';

class CopilotStudioService {
  constructor() {
    this.conversationId = null;
    this.token = null;
    this.tokenExpiresAt = 0;
    this.renewal = null;
    this.watermark = null;
    this.streamUrl = null;
    this.pollingInterval = null;
    this.userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Initialize connection to Copilot Studio via Direct Line
   * @returns {Promise<object>} Connection details
   */
  async startConversation() {
    const validation = validateConfig();
    if (!validation.isValid) {
      console.error('Copilot Studio configuration errors:', validation.errors);
      throw new Error('Invalid Copilot Studio configuration');
    }

    try {
      // Short-lived token from our server; the Direct Line secret stays there.
      const tokenResponse = await fetch(copilotStudioConfig.tokenEndpoint, { method: 'POST' });
      if (!tokenResponse.ok) {
        throw new Error(`Failed to get a Direct Line token: ${tokenResponse.statusText}`);
      }
      const { token, expires_in: expiresIn } = await tokenResponse.json();
      if (!token) {
        throw new Error('Direct Line token endpoint returned no token');
      }

      const response = await fetch(`${copilotStudioConfig.directLineEndpoint}/conversations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to start conversation: ${response.statusText}`);
      }

      const data = await response.json();
      this.conversationId = data.conversationId;
      this.token = data.token || token;
      this.setTokenExpiry(data.expires_in || expiresIn);
      this.streamUrl = data.streamUrl;

      console.log('Copilot Studio conversation started:', this.conversationId);
      return {
        conversationId: this.conversationId,
        success: true,
      };
    } catch (error) {
      console.error('Error starting Copilot Studio conversation:', error);
      throw error;
    }
  }

  /**
   * Remember when the Direct Line token expires (expires_in is in seconds;
   * Direct Line tokens last 30 minutes when it is missing).
   */
  setTokenExpiry(expiresIn) {
    const seconds = Number(expiresIn) > 0 ? Number(expiresIn) : 1800;
    this.tokenExpiresAt = Date.now() + seconds * 1000;
  }

  /**
   * Keep the Direct Line token usable. With under 2 minutes left, refresh it
   * (Direct Line refreshes a token with itself); if that fails, keep the
   * conversation and retry next time. Only an expired token, which cannot be
   * refreshed and can no longer reach the old conversation, starts a new one.
   */
  async ensureFreshToken({ start = false } = {}) {
    // Sends and polls that arrive during a refresh or restart wait for the
    // same one, so overlapping calls never start two conversations.
    // With start: true, a missing conversation is started the same way.
    if (this.renewal) {
      return this.renewal;
    }
    let job = null;
    if (!this.conversationId) {
      if (start) {
        job = () => this.startConversation();
      }
    } else if (Date.now() >= this.tokenExpiresAt - 120000) {
      job = () => this.renewToken();
    }
    if (!job) {
      return undefined;
    }
    this.renewal = job().finally(() => {
      this.renewal = null;
    });
    return this.renewal;
  }

  async renewToken() {
    if (Date.now() < this.tokenExpiresAt) {
      try {
        const response = await fetch(`${copilotStudioConfig.directLineEndpoint}/tokens/refresh`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${this.token}` },
        });
        if (response.ok) {
          const data = await response.json();
          this.token = data.token;
          this.setTokenExpiry(data.expires_in);
          return;
        }
      } catch (error) {
        console.warn('Direct Line token refresh failed; will retry', error);
      }
      // If the token still works, keep this conversation (and any reply on
      // its way) and try the refresh again on the next send or poll. If it
      // expired while the refresh was failing, fall through and start over.
      if (Date.now() < this.tokenExpiresAt) {
        return;
      }
    }
    await this.restartConversation();
  }

  /**
   * Start over with a new server-issued token and a new conversation.
   */
  async restartConversation() {
    this.conversationId = null;
    this.token = null;
    this.tokenExpiresAt = 0;
    this.watermark = null;
    this.streamUrl = null;
    await this.startConversation();
  }

  /**
   * Send a message to Copilot Studio
   * @param {string} text - The message text
   * @param {object} metadata - Additional metadata (user info, context, etc.)
   * @returns {Promise<object>} Send confirmation
   */
  async sendMessage(text, metadata = {}) {
    try {
      await this.ensureFreshToken({ start: true });
      const activity = {
        type: 'message',
        from: {
          id: this.userId,
          name: metadata.userName || 'User',
        },
        text: text,
        locale: copilotStudioConfig.bot.locale,
        timestamp: new Date().toISOString(),
        channelData: metadata.channelData || {},
      };

      const response = await fetch(
        `${copilotStudioConfig.directLineEndpoint}/conversations/${this.conversationId}/activities`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(activity),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to send message: ${response.statusText}`);
      }

      const data = await response.json();
      return {
        id: data.id,
        success: true,
      };
    } catch (error) {
      console.error('Error sending message to Copilot Studio:', error);
      throw error;
    }
  }

  /**
   * Get messages from Copilot Studio
   * @returns {Promise<Array>} Array of activities/messages
   */
  async getMessages() {
    if (!this.conversationId && !this.renewal) {
      return [];
    }

    try {
      await this.ensureFreshToken();
      if (!this.conversationId) {
        return [];
      }
      // A restart can happen while this request is in flight: remember which
      // conversation it belongs to and drop its answer if that one is gone.
      const conversationId = this.conversationId;
      const url = new URL(
        `${copilotStudioConfig.directLineEndpoint}/conversations/${conversationId}/activities`
      );
      
      if (this.watermark) {
        url.searchParams.append('watermark', this.watermark);
      }

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get messages: ${response.statusText}`);
      }

      const data = await response.json();
      if (this.conversationId !== conversationId) {
        return [];
      }
      this.watermark = data.watermark;

      // Filter to only bot messages that are new
      const botMessages = data.activities
        .filter(activity => activity.from.id !== this.userId && activity.type === 'message')
        .map(activity => ({
          id: activity.id,
          text: activity.text,
          timestamp: activity.timestamp,
          type: activity.type,
          suggestedActions: activity.suggestedActions,
          attachments: activity.attachments,
          channelData: activity.channelData,
        }));

      return botMessages;
    } catch (error) {
      console.error('Error getting messages from Copilot Studio:', error);
      return [];
    }
  }

  /**
   * Start polling for new messages (alternative to WebSocket)
   * @param {Function} onMessage - Callback when new message arrives
   * @param {number} interval - Polling interval in ms (default 1000)
   */
  startPolling(onMessage, interval = 1000) {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }

    let lastMessageCount = 0;

    this.pollingInterval = setInterval(async () => {
      const messages = await this.getMessages();
      
      // Only trigger callback for new messages
      if (messages.length > lastMessageCount) {
        const newMessages = messages.slice(lastMessageCount);
        newMessages.forEach(message => onMessage(message));
      }
      
      lastMessageCount = messages.length;
    }, interval);
  }

  /**
   * Stop polling for messages
   */
  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  /**
   * End the conversation
   */
  async endConversation() {
    this.stopPolling();
    
    if (this.conversationId) {
      try {
        // Send end of conversation activity
        await fetch(
          `${copilotStudioConfig.directLineEndpoint}/conversations/${this.conversationId}/activities`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${this.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              type: 'endOfConversation',
              from: { id: this.userId },
            }),
          }
        );
      } catch (error) {
        console.error('Error ending conversation:', error);
      }

      this.conversationId = null;
      this.watermark = null;
      this.streamUrl = null;
    }
  }

  /**
   * Reset the service (for new conversations)
   */
  reset() {
    this.endConversation();
    this.userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
const copilotStudioService = new CopilotStudioService();
export default copilotStudioService;
