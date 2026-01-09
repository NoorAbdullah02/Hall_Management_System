// Tabs component
export const Tabs = ({ children, defaultValue, className = '' }: any) => {
    const [value, setValue] = React.useState(defaultValue);

    return (
        <div className={className} data-value={value} data-set-value={setValue}>
            {React.Children.map(children, child =>
                React.cloneElement(child, { value, setValue })
            )}
        </div>
    );
};

export const TabsList = ({ children, className = '', value, setValue }: any) => {
    return (
        <div className={className}>
            {React.Children.map(children, child =>
                React.cloneElement(child, { value, setValue })
            )}
        </div>
    );
};

export const TabsTrigger = ({ children, value: triggerValue, className = '', value: currentValue, setValue }: any) => {
    const isActive = currentValue === triggerValue;

    return (
        <button
            onClick={() => setValue(triggerValue)}
            className={`px-4 py-2 text-sm font-medium transition-all ${className} ${isActive ? 'text-white' : 'text-gray-400 hover:text-white'
                }`}
            data-state={isActive ? 'active' : 'inactive'}
        >
            {children}
        </button>
    );
};

export const TabsContent = ({ children, value: triggerValue, value: currentValue }: any) => {
    if (currentValue !== triggerValue) return null;

    return <div>{children}</div>;
};

import React from 'react';
