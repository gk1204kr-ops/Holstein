/**
 * Extensible Courier / Shipping Provider Interface.
 * Keeps the architecture ready for Shiprocket / Delhivery / BlueDart without fabricating fake tracking.
 */
export interface ShipmentRequest {
  orderNumber: string;
  recipientName: string;
  phone: string;
  pincode: string;
  weightKg: number;
}

export interface ShipmentResult {
  dispatched: boolean;
  providerName: string;
  awbCode?: string;
  trackingUrl?: string;
  message: string;
}

export interface IShippingProvider {
  readonly name: string;
  isConfigured(): boolean;
  createShipment(req: ShipmentRequest): Promise<ShipmentResult>;
}

class UnconfiguredCourierProvider implements IShippingProvider {
  public readonly name = 'NONE';
  public isConfigured(): boolean {
    return false;
  }
  public async createShipment(req: ShipmentRequest): Promise<ShipmentResult> {
    return {
      dispatched: false,
      providerName: this.name,
      message: `Manual fulfillment required for order ${req.orderNumber}; no external courier provider is configured.`,
    };
  }
}

export const shippingService: IShippingProvider = new UnconfiguredCourierProvider();
