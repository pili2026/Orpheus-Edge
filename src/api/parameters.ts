import api from '@/api/client'
import type {
  ReadSingleParameterRequest,
  ReadMultipleParametersRequest,
  WriteParameterRequest,
  ReadParameterResponse,
  ReadMultipleParametersResponse,
  WriteParameterResponse,
} from '@/types/parameter'

export const parametersApi = {
  /**
   * Read one parameter
   */
  async read(deviceId: string, parameter: string): Promise<ReadParameterResponse> {
    const payload: ReadSingleParameterRequest = {
      device_id: deviceId,
      parameter: parameter,
    }

    const response = await api.post<ReadParameterResponse>('/parameters/read', payload)
    return response.data
  },

  /**
   * Read several parameters
   */
  async readMultiple(
    deviceId: string,
    parameters: string[],
  ): Promise<ReadMultipleParametersResponse> {
    const payload: ReadMultipleParametersRequest = {
      device_id: deviceId,
      parameters: parameters,
    }

    const response = await api.post<ReadMultipleParametersResponse>(
      '/parameters/read-multiple',
      payload,
    )
    return response.data
  },

  /**
   * Write a parameter
   */
  async write(
    deviceId: string,
    parameter: string,
    value: number,
    force: boolean = false,
  ): Promise<WriteParameterResponse> {
    const payload: WriteParameterRequest = {
      device_id: deviceId,
      parameter: parameter,
      value: value,
      force: force,
    }

    const response = await api.post<WriteParameterResponse>('/parameters/write', payload)
    return response.data
  },
}
