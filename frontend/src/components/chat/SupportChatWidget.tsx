'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useStoreSettings, getWhatsappUrl } from '@/hooks/useStoreSettings';

export function SupportChatWidget() {
  const settings = useStoreSettings();
  const [isOpen, setIsOpen] = useState(false);

  const toggleChat = () => setIsOpen(prev => !prev);
  const closeChat = () => setIsOpen(false);

  return (
    <>
      {/* ===== FLOATING CHAT POPUP ===== */}
      <div className={`chat-popup-widget ${isOpen ? 'open' : ''}`} id="chatPopupWidget">
        <div className="chat-popup-header">
          <div className="chat-popup-title">
            <div className="chat-icon-bg">
              <i className="fas fa-comment-dots"></i>
            </div>
            <div>
              <div className="chat-popup-title-text">Zora Support</div>
              <div className="chat-popup-status-text">
                <span className="chat-popup-status-dot"></span> Online - Usually replies instantly
              </div>
            </div>
          </div>
          <button type="button" className="chat-close-btn" onClick={closeChat} aria-label="Close Chat">
            <i className="fas fa-times"></i>
          </button>
        </div>
        <div className="chat-popup-body">
          <div className="chat-bubble">
            Welcome to ZORA! 👋<br />
            How can we help you today?
          </div>
          <div className="chat-links">
            <Link href="/shop" onClick={closeChat} className="chat-link-btn">
              <span>🛍️ Browse Products</span> <i className="fas fa-external-link-alt"></i>
            </Link>
            <Link href="/order-track" onClick={closeChat} className="chat-link-btn">
              <span>📦 Track My Order</span> <i className="fas fa-external-link-alt"></i>
            </Link>
            <a href={getWhatsappUrl(settings)} className="chat-link-btn" target="_blank" rel="noopener noreferrer">
              <span>💬 WhatsApp Us</span>
            </a>
            <Link href="/how-to-order" onClick={closeChat} className="chat-link-btn">
              <span>❓ How to Order?</span>
            </Link>
            <Link href="/delivery-info" onClick={closeChat} className="chat-link-btn">
              <span>🚚 Delivery Info</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Floating Action Button */}
      <button type="button" className="floating-chat-btn" onClick={toggleChat} aria-label="Customer Support">
        <i className="fas fa-comment-dots"></i>
        <div className="help-text-wrapper">
          <span className="help-text">Customer Support</span>
        </div>
      </button>
    </>
  );
}
