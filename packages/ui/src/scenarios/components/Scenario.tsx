import { useState } from 'react';

import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Checkbox } from '../../components/Checkbox';
import { ColorField } from '../../components/ColorField';
import { ControlSection } from '../../components/ControlSection';
import { FileInput } from '../../components/FileInput';
import { Grid } from '../../components/Grid';
import { Led } from '../../components/Led';
import { NumberField } from '../../components/NumberField';
import { RadioGroup } from '../../components/RadioGroup';
import { Readout } from '../../components/Readout';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { Slider } from '../../components/Slider';
import { Stack } from '../../components/Stack';
import { Text } from '../../components/Text';
import { TextArea } from '../../components/TextArea';
import { TextInput } from '../../components/TextInput';
import type { ColorNames } from '../../tokens/tint.stylex';
import { COLOR_NAMES } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

const RADIO_OPTIONS = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
];

const SEGMENTED_OPTIONS = [
    { value: 'alpha', label: 'Alpha' },
    { value: 'beta', label: 'Beta' },
    { value: 'gamma', label: 'Gamma' },
];

export function Scenario({ selector }: ScenarioProps) {
    const [activeColor, setActiveColor] = useState<ColorNames>('aurora');
    const [isDisabled, setIsDisabled] = useState(false);
    const [isInvalid, setIsInvalid] = useState(false);

    const [sliderValue, setSliderValue] = useState(64);
    const [numberValue, setNumberValue] = useState(42);
    const [colorValue, setColorValue] = useState('#83a598');
    const [checked, setChecked] = useState(true);
    const [radioValue, setRadioValue] = useState('medium');
    const [segmentedValue, setSegmentedValue] = useState('alpha');
    const [selectValue, setSelectValue] = useState<ColorNames>('aurora');
    const [textValue, setTextValue] = useState('Gruvbox');
    const [textAreaValue, setTextAreaValue] = useState('Multiline notes for testing.');
    const [fileName, setFileName] = useState<string | null>(null);

    return (
        <ScenarioShell
            title="Components"
            selector={selector}
            controls={
                <ControlSection title="Global State">
                    <Select
                        label="Tint"
                        options={COLOR_NAMES}
                        value={activeColor}
                        onValueChange={setActiveColor}
                    />
                    <Checkbox
                        label="Disabled"
                        checked={isDisabled}
                        onCheckedChange={setIsDisabled}
                    />
                    <Checkbox label="Invalid" checked={isInvalid} onCheckedChange={setIsInvalid} />
                </ControlSection>
            }
        >
            <Stack gap="16">
                <SectionHeading title="Components" />

                <Card color={activeColor} background="soft" border="subtle">
                    <Stack gap="8">
                        <Text>Buttons &amp; Status</Text>
                        <Text variant="muted">Muted helper copy on the active tint.</Text>
                        <Stack direction="horizontal" gap="8" alignItem="center">
                            <Button
                                color={activeColor}
                                background="solid"
                                border="strong"
                                disabled={isDisabled}
                            >
                                Solid
                            </Button>
                            <Button
                                color={activeColor}
                                background="soft"
                                border="subtle"
                                disabled={isDisabled}
                            >
                                Soft
                            </Button>
                            <Button
                                color={activeColor}
                                background="none"
                                border="subtle"
                                disabled={isDisabled}
                            >
                                Ghost
                            </Button>
                        </Stack>
                        <Stack direction="horizontal" gap="8" alignItem="center">
                            <Led color={activeColor} />
                            <Badge color={activeColor}>{activeColor}</Badge>
                            <Readout label="Slider" value={sliderValue} color={activeColor} />
                            <Readout label="File" value={fileName ?? 'none'} color={activeColor} />
                        </Stack>
                    </Stack>
                </Card>

                <Card color={activeColor} background="soft" border="subtle">
                    <Stack gap="16">
                        <Text>Form Controls</Text>
                        <Grid columns="auto-fit" gap="16">
                            <Slider
                                label="Slider"
                                direction="vertical"
                                min={0}
                                max={100}
                                value={sliderValue}
                                onValueChange={setSliderValue}
                                disabled={isDisabled}
                            />
                            <RadioGroup
                                label="Radio Group"
                                direction="vertical"
                                name="components-radio"
                                color={activeColor}
                                options={RADIO_OPTIONS}
                                value={radioValue}
                                onValueChange={setRadioValue}
                                disabled={isDisabled}
                            />
                            <NumberField
                                label="Number"
                                value={numberValue}
                                onValueChange={setNumberValue}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid number' : undefined}
                            />
                            <ColorField
                                label="Color"
                                value={colorValue}
                                onValueChange={setColorValue}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid color' : undefined}
                            />
                            <Select
                                label="Select"
                                options={COLOR_NAMES}
                                value={selectValue}
                                onValueChange={setSelectValue}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid selection' : undefined}
                            />
                            <TextInput
                                label="Text Input"
                                value={textValue}
                                onValueChange={setTextValue}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid input' : undefined}
                            />
                            <FileInput
                                label="File Input"
                                color={activeColor}
                                disabled={isDisabled}
                                onFile={(file) => setFileName(file.name)}
                            />
                            <TextArea
                                label="Text Area"
                                value={textAreaValue}
                                onValueChange={setTextAreaValue}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid notes' : undefined}
                            />
                        </Grid>
                        <Stack direction="horizontal" justify="start" gap="16">
                            <Checkbox
                                label="Checkbox"
                                color={activeColor}
                                checked={checked}
                                onCheckedChange={setChecked}
                                disabled={isDisabled}
                            />
                            <RadioGroup
                                label="Radio Group"
                                direction="horizontal"
                                name="components-radio-horizontal"
                                color={activeColor}
                                options={RADIO_OPTIONS}
                                value={radioValue}
                                onValueChange={setRadioValue}
                                disabled={isDisabled}
                            />
                            <Slider
                                label="Slider"
                                direction="horizontal"
                                min={0}
                                max={100}
                                value={sliderValue}
                                onValueChange={setSliderValue}
                                disabled={isDisabled}
                            />
                            <Segmented
                                label="Segmented"
                                color={activeColor}
                                options={SEGMENTED_OPTIONS}
                                value={segmentedValue}
                                onValueChange={setSegmentedValue}
                                disabled={isDisabled}
                            />
                        </Stack>
                    </Stack>
                </Card>
            </Stack>
        </ScenarioShell>
    );
}
