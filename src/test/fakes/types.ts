export const HID_REPORT_ID = 0x00;
export const HID_REPORT_LENGTH = 32;
export const HID_WRITE_LENGTH = HID_REPORT_LENGTH + 1;

export interface HidRawDeviceInfo {
  vendor_id: number;
  product_id: number;
  serial_number: string;
  usage_page: number;
  usage: number;
  path: string;
  manufacturer_string: string;
  product_string: string;
}

