"""
SMS Utility Module for Repair Job Notifications
Supports Twilio and TextLocal APIs
"""
import os
import logging
from typing import Optional
from dotenv import load_dotenv

logger = logging.getLogger(__name__)
load_dotenv()

# SMS Provider Configuration
SMS_PROVIDER = os.environ.get("SMS_PROVIDER", "twilio")  # twilio or textlocal

# Twilio Configuration
TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID")
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN")
TWILIO_PHONE_NUMBER = os.environ.get("TWILIO_PHONE_NUMBER")

# TextLocal Configuration
TEXTLOCAL_API_KEY = os.environ.get("TEXTLOCAL_API_KEY")
TEXTLOCAL_SENDER = os.environ.get("TEXTLOCAL_SENDER", "TXTLCL")

# WhatsApp (Twilio) Configuration
WHATSAPP_FROM = os.environ.get("WHATSAPP_FROM")
MESSAGE_CHANNEL = os.environ.get("MESSAGE_CHANNEL", "sms")  # sms or whatsapp


def normalize_phone_e164(phone_number: str) -> str:
    formatted_phone = phone_number.replace(" ", "").replace("-", "")
    if not formatted_phone.startswith("+"):
        if formatted_phone.startswith("0"):
            formatted_phone = "+91" + formatted_phone[1:]
        else:
            formatted_phone = "+91" + formatted_phone
    return formatted_phone


def normalize_phone_textlocal(phone_number: str) -> str:
    formatted_phone = phone_number.replace(" ", "").replace("-", "")
    if formatted_phone.startswith("0"):
        formatted_phone = formatted_phone[1:]
    if not formatted_phone.startswith("91"):
        formatted_phone = "91" + formatted_phone
    return formatted_phone


def send_sms_twilio(phone_number: str, message: str) -> bool:
    """Send SMS using Twilio API"""
    try:
        from twilio.rest import Client
        
        if not all([TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER]):
            logger.warning("Twilio credentials not configured")
            return False
        
        client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        
        # Format phone number (remove spaces, add country code if needed)
        formatted_phone = normalize_phone_e164(phone_number)
        
        message_obj = client.messages.create(
            body=message,
            from_=TWILIO_PHONE_NUMBER,
            to=formatted_phone
        )
        
        logger.info(f"SMS sent via Twilio to {formatted_phone}: {message_obj.sid}")
        return True
    except ImportError:
        logger.error("Twilio library not installed. Install with: pip install twilio")
        return False
    except Exception as e:
        logger.error(f"Failed to send SMS via Twilio: {e}")
        return False


def send_sms_textlocal(phone_number: str, message: str) -> bool:
    """Send SMS using TextLocal API"""
    try:
        import requests
        
        if not TEXTLOCAL_API_KEY:
            logger.warning("TextLocal API key not configured")
            return False
        
        # Format phone number for TextLocal (Indian format)
        formatted_phone = normalize_phone_textlocal(phone_number)
        
        url = "https://api.textlocal.in/send/"
        payload = {
            "apikey": TEXTLOCAL_API_KEY,
            "numbers": formatted_phone,
            "message": message,
            "sender": TEXTLOCAL_SENDER
        }
        
        response = requests.post(url, data=payload)
        result = response.json()
        
        if result.get("status") == "success":
            logger.info(f"SMS sent via TextLocal to {formatted_phone}")
            return True
        else:
            logger.error(f"TextLocal API error: {result.get('errors', [])}")
            return False
    except ImportError:
        logger.error("Requests library not installed. Install with: pip install requests")
        return False
    except Exception as e:
        logger.error(f"Failed to send SMS via TextLocal: {e}")
        return False


def send_repair_status_sms(phone_number: str, job_id: str, status: str, device_model: Optional[str] = None) -> bool:
    """
    Send SMS notification for repair job status update
    """
    # Create message based on status
    if status.lower() == "ready for delivery":
        message = f"Your repair job {job_id} is ready for pickup!"
        if device_model:
            message += f" Device: {device_model}"
        message += " Please visit our store to collect your device. Thank you!"
    elif status.lower() == "delivered":
        message = f"Your repair job {job_id} has been completed successfully!"
        if device_model:
            message += f" Device: {device_model}"
        message += " Please visit our store to collect your device. Thank you!"
    else:
        message = f"Repair job {job_id} status updated to: {status}"
        if device_model:
            message += f" Device: {device_model}"
    
    # Send via configured provider
    if SMS_PROVIDER.lower() == "twilio":
        return send_sms_twilio(phone_number, message)
    elif SMS_PROVIDER.lower() == "textlocal":
        return send_sms_textlocal(phone_number, message)
    else:
        logger.warning(f"Unknown SMS provider: {SMS_PROVIDER}")
        return False


def send_order_confirmation_sms(phone_number: str, order_id: str, total_amount: float) -> bool:
    """Send SMS confirmation for retailer order"""
    message = f"Your order {order_id} has been received! Total: ₹{total_amount:.2f}. We'll notify you once it's approved."
    
    if SMS_PROVIDER.lower() == "twilio":
        return send_sms_twilio(phone_number, message)
    elif SMS_PROVIDER.lower() == "textlocal":
        return send_sms_textlocal(phone_number, message)
    else:
        return False


def send_whatsapp_twilio(phone_number: str, message: str) -> bool:
    """Send WhatsApp message using Twilio API"""
    try:
        from twilio.rest import Client

        if not all([TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN]):
            logger.warning("Twilio credentials not configured")
            return False

        if not WHATSAPP_FROM and not TWILIO_PHONE_NUMBER:
            logger.warning("WhatsApp sender not configured")
            return False

        client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

        formatted_phone = normalize_phone_e164(phone_number)
        whatsapp_from = WHATSAPP_FROM or f"whatsapp:{TWILIO_PHONE_NUMBER}"

        message_obj = client.messages.create(
            body=message,
            from_=whatsapp_from,
            to=f"whatsapp:{formatted_phone}"
        )

        logger.info(f"WhatsApp sent via Twilio to {formatted_phone}: {message_obj.sid}")
        return True
    except ImportError:
        logger.error("Twilio library not installed. Install with: pip install twilio")
        return False
    except Exception as e:
        logger.error(f"Failed to send WhatsApp via Twilio: {e}")
        return False


def send_message(phone_number: str, message: str, channel: Optional[str] = None) -> bool:
    """Send a message via SMS or WhatsApp based on the selected channel."""
    selected_channel = (channel or MESSAGE_CHANNEL).lower()
    if selected_channel == "whatsapp":
        return send_whatsapp_twilio(phone_number, message)

    if SMS_PROVIDER.lower() == "twilio":
        return send_sms_twilio(phone_number, message)
    if SMS_PROVIDER.lower() == "textlocal":
        return send_sms_textlocal(phone_number, message)

    logger.warning(f"Unknown SMS provider: {SMS_PROVIDER}")
    return False


def send_sale_thank_you_message(phone_number: str, customer_name: str, total_amount: float, channel: Optional[str] = None) -> bool:
    message = (
        f"Thank you {customer_name} for your purchase! "
        f"Total: INR {total_amount:.2f}. We appreciate your business."
    )
    return send_message(phone_number, message, channel=channel)


def send_overdue_reminder_message(phone_number: str, customer_name: str, balance: float, days_overdue: int, channel: Optional[str] = None) -> bool:
    message = (
        f"Hello {customer_name}, your outstanding balance is INR {balance:.2f}. "
        f"It has been over {days_overdue} days. Please clear the dues at your convenience."
    )
    return send_message(phone_number, message, channel=channel)
