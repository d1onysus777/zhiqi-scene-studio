/** 基于 UIContext 的统一提示与确认框封装，页面不再直接调用全局 UI 接口。 */

import { UIContext } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';

const HILOG_DOMAIN: number = 0x5A51;
const HILOG_TAG: string = 'ZhiQi';

export function showToastMessage(uiContext: UIContext, message: string, duration: number): void {
  if (message.length === 0) {
    return;
  }
  try {
    uiContext.getPromptAction().showToast({ message: message, duration: duration });
  } catch (error) {
    hilog.warn(HILOG_DOMAIN, HILOG_TAG, '显示提示消息失败');
  }
}

export function showConfirmDialog(
  uiContext: UIContext,
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
  onFailure: () => void
): void {
  try {
    uiContext.showAlertDialog({
      title: title,
      message: message,
      autoCancel: true,
      alignment: DialogAlignment.Center,
      primaryButton: {
        value: '取消',
        action: () => {
        }
      },
      secondaryButton: {
        value: confirmLabel,
        fontColor: '#B5523B',
        action: () => {
          onConfirm();
        }
      }
    });
  } catch (error) {
    hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开确认对话框失败');
    onFailure();
  }
}
