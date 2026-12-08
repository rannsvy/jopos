import { getDataAdapter } from './dataAdapter';
import type {
  ConfirmShipmentPayload,
  CreateProcurementPayload,
  CreateShipmentPayload,
  ShipmentFilterParams,
} from './types';

export const procurementApi = {
  getProcurements: () => getDataAdapter().getProcurements(),
  createProcurement: (payload: CreateProcurementPayload) =>
    getDataAdapter().createProcurement(payload),
  getShipments: (filters?: ShipmentFilterParams) => getDataAdapter().getShipments(filters),
  createShipment: (payload: CreateShipmentPayload) => getDataAdapter().createShipment(payload),
  confirmShipment: (shipmentId: string, payload: ConfirmShipmentPayload) =>
    getDataAdapter().confirmShipment(shipmentId, payload),
};
