import * as RadixSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { forwardRef } from 'react'

export type Option = { value: string; label: string }

type Props = {
  id?: string
  value: string
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  name?: string
  onBlur?: () => void
  'aria-describedby'?: string
}

/** A select built on Radix, styled like the inputs. An empty value shows the placeholder. */
export const Select = forwardRef<HTMLButtonElement, Props>(function Select(
  {
    id,
    value,
    onChange,
    options,
    placeholder = 'Choose…',
    disabled,
    invalid,
    name,
    onBlur,
    ...aria
  },
  ref,
) {
  return (
    <RadixSelect.Root value={value} onValueChange={onChange} disabled={disabled} name={name}>
      <RadixSelect.Trigger
        ref={ref}
        id={id}
        className="select-trigger"
        aria-invalid={invalid || undefined}
        onBlur={onBlur}
        aria-describedby={aria['aria-describedby']}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <RadixSelect.Icon>
          <ChevronDown size={16} aria-hidden="true" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className="select-content" position="popper" sideOffset={4}>
          <RadixSelect.Viewport>
            {options.map((option) => (
              <RadixSelect.Item key={option.value} value={option.value} className="select-item">
                <RadixSelect.ItemIndicator className="select-item-indicator">
                  <Check size={14} aria-hidden="true" />
                </RadixSelect.ItemIndicator>
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
})
