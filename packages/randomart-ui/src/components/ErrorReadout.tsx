import { ControlField } from '@repo/ui/components/ControlField';
import { Grid } from '@repo/ui/components/Grid';
import { Text } from '@repo/ui/components/Text';

import { useActionErrors } from '../stores/errorStore';

export function ErrorReadout() {
    const actionErrors = useActionErrors();

    if (actionErrors.length === 0) {
        return null;
    }

    return (
        <Grid columns="1" gap="2">
            {actionErrors.map((error, index) => (
                <ControlField key={index} label="Action Error">
                    <Text>{error.message}</Text>
                </ControlField>
            ))}
        </Grid>
    );
}
