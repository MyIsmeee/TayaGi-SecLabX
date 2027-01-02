import { Button as ButtonPrimitive } from '@base-ui/react/button'

// shadcn/ui Base UI 按钮。站点主操作与次操作共用键盘焦点和禁用状态。
export function Button({ variant = 'primary', ...props }: Omit<ButtonPrimitive.Props, 'className'> & {
  variant?: 'primary' | 'quiet'
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={variant === 'primary' ? 'action' : 'quiet'}
      {...props}
    />
  )
}
