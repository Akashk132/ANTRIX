import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Github, Linkedin, Mail, Send } from 'lucide-react';
import { contact } from '../content';

const channels = [
  { label: 'Email', icon: Mail, href: contact.email && 'mailto:' + contact.email },
  { label: 'LinkedIn', icon: Linkedin, href: contact.linkedin },
  { label: 'GitHub', icon: Github, href: contact.github },
];

export default function ContactPortal({ onSignal }: { onSignal: () => void }) {
  const [feedback, setFeedback] = useState('');

  async function transmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const email = String(data.get('email')).trim();
    const message = String(data.get('message')).trim();
    if (!name || !message) {
      setFeedback('Enter your name and a message to continue.');
      return;
    }
    const subject = 'Portfolio inquiry from ' + name;
    const body = name + ' <' + email + '>\n\n' + message;
    onSignal();
    if (contact.email) {
      window.location.href = 'mailto:' + contact.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      setFeedback('Your email draft is ready to send in your email app.');
      return;
    }
    try {
      await navigator.clipboard.writeText(subject + '\n\n' + body);
      setFeedback('Draft copied. Akash’s contact address is pending.');
    } catch {
      const url = URL.createObjectURL(new Blob([subject + '\n\n' + body], { type: 'text/plain' }));
      const download = document.createElement('a');
      download.href = url;
      download.download = 'akash-message-draft.txt';
      download.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
      setFeedback('Draft downloaded. Akash’s contact address is pending.');
    }
  }

  return (
    <div className="contact-layout">
      <div className="contact-side">
        <div className="contact-channels" aria-label="Contact channels" data-reveal>
          {channels.map(({ label, icon: Icon, href }) => href ? (
            <a className="channel" key={label} href={href} target={label === 'Email' ? undefined : '_blank'} rel="noreferrer">
              <Icon size={17} /><span>{label}</span><ArrowUpRight size={14} />
            </a>
          ) : (
            <span className="channel channel-pending" key={label}><Icon size={17} /><span>{label}</span><small>Pending</small></span>
          ))}
        </div>
      </div>
      <form className="contact-form" onSubmit={(event) => void transmit(event)} data-reveal>
        <div className="form-row">
          <label>Name<input name="name" autoComplete="name" placeholder="Your name" required maxLength={100} /></label>
          <label>Email<input name="email" autoComplete="email" type="email" placeholder="you@example.com" required maxLength={180} /></label>
        </div>
        <label>Message<textarea name="message" placeholder="Tell me about your idea" required rows={5} maxLength={2000} /></label>
        <div className="form-actions">
          <button className="button button-primary" type="submit">Transmit Message <Send size={16} /></button>
          {!contact.email && <span className="form-note">Draft only until an email address is added.</span>}
        </div>
        <p className="form-feedback" role="status">{feedback}</p>
      </form>
    </div>
  );
}
