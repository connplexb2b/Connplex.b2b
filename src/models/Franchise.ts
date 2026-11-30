import mongoose, { Schema, Document } from 'mongoose';

export interface IVistaConfig {
  integrationType: 'DC_ENGINE_SOAP' | 'ASMX_JSON' | 'BOTH';
  dcEngineUrl: string;
  endpointServerId: string;
  asmxBaseUrl?: string;
  vistaWebServiceUrl?: string;
  vistaWebServiceIp?: string;
  licenseCode?: string;
  websiteLicenseNumber?: string;
  vistaCentralLicenseNo?: string;
  cinemaBranchCode?: string;
  vistaCentralBranchCode?: string;
  workstationPrefixes?: string[];
  glassItemIds?: string[];
}

export interface IDashboardConfig {
  enabledModules: string[];
  royaltyPercent: number;
  currency: string;
}

export interface IFranchise extends Document {
  franchiseCode: string; // Unique PK, e.g. 'FR-CL16', 'FR-CN01'
  name: string; // e.g. 'Connplex Luxuriance Ahilyanagar'
  city: string;
  state: string;
  vistaCinemaId: string; // Maps to Vista tblCinema.Cinema_strID (e.g. 'CL16', 'CN01', 'SOUTH BOPA')
  vistaCinemaName: string;
  locationKey?: string;
  provisionKey?: string; // Admin-supplied franchise key (Vista EndpointServerId / Cinema Key)
  screenCount: number;
  totalSeatCapacity: number;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  ownerUserId?: string;
  ownerName?: string;
  contactEmail?: string;
  contactPhone?: string;
  vistaConfig?: IVistaConfig;
  dashboardConfig?: IDashboardConfig;
  createdAt: Date;
  updatedAt: Date;
}

const FranchiseSchema = new Schema<IFranchise>(
  {
    franchiseCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    vistaCinemaId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    vistaCinemaName: {
      type: String,
      required: true,
      trim: true,
    },
    locationKey: {
      type: String,
      trim: true,
      index: true,
    },
    provisionKey: {
      type: String,
      trim: true,
      index: true,
    },
    screenCount: {
      type: Number,
      default: 2,
    },
    totalSeatCapacity: {
      type: Number,
      default: 300,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'PENDING'],
      default: 'ACTIVE',
      index: true,
    },
    ownerUserId: {
      type: String,
      default: null,
    },
    ownerName: {
      type: String,
      default: null,
    },
    contactEmail: {
      type: String,
      default: null,
    },
    contactPhone: {
      type: String,
      default: null,
    },
    vistaConfig: {
      integrationType: {
        type: String,
        enum: ['DC_ENGINE_SOAP', 'ASMX_JSON', 'BOTH'],
        default: 'DC_ENGINE_SOAP',
      },
      dcEngineUrl: {
        type: String,
        default: 'http://103.129.101.135/WSVistaDCEngine/DCEngineService.asmx',
      },
      endpointServerId: {
        type: String,
        default: '192.168.110.2',
      },
      asmxBaseUrl: {
        type: String,
        default: 'http://14.194.50.141',
      },
      vistaWebServiceUrl: {
        type: String,
        default: '',
      },
      vistaWebServiceIp: {
        type: String,
        default: '',
      },
      licenseCode: {
        type: String,
        default: '',
      },
      websiteLicenseNumber: {
        type: String,
        default: '',
      },
      vistaCentralLicenseNo: {
        type: String,
        default: '',
      },
      cinemaBranchCode: {
        type: String,
        default: '',
      },
      vistaCentralBranchCode: {
        type: String,
        default: '',
      },
      workstationPrefixes: {
        type: [String],
        default: ['CPKHC', 'CPKHFC'],
      },
      glassItemIds: {
        type: [String],
        default: ['1'],
      },
    },
    dashboardConfig: {
      enabledModules: {
        type: [String],
        default: ['overview', 'movies', 'finance', 'offers'],
      },
      royaltyPercent: {
        type: Number,
        default: 5.0,
      },
      currency: {
        type: String,
        default: 'INR',
      },
    },
  },
  {
    timestamps: true,
  }
);

export const Franchise =
  mongoose.models.Franchise || mongoose.model<IFranchise>('Franchise', FranchiseSchema);

export default Franchise;
