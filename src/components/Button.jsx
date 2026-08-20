export default function Button({ variant = 'primary', className = '', icon: Icon, children, ...props }) {
  return (
    <button className={`button button--${variant} ${className}`} {...props}>
      {Icon && <Icon size={17} strokeWidth={2} aria-hidden="true" />}
      <span>{children}</span>
    </button>
  )
}
