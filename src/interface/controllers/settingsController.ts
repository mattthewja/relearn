import type { SettingsDto } from '../../application/dto';
import type { GetSettings, SetOpenAtLogin } from '../../application/usecases/settingsUseCases';

export class SettingsController {
  constructor(private readonly getSettings: GetSettings, private readonly setOpenAtLoginUseCase: SetOpenAtLogin) {}

  get(): Promise<SettingsDto> {
    return this.getSettings.execute();
  }

  setOpenAtLogin(enabled: boolean): Promise<void> {
    return this.setOpenAtLoginUseCase.execute({ enabled });
  }
}
