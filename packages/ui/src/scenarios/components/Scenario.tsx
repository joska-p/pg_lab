import * as stylex from '@stylexjs/stylex';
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
import { space } from '../../tokens/const.stylex';
import type { ColorNames } from '../../tokens/tint.stylex';
import { COLOR_NAMES, isColorName } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

const COLOR_OPTIONS = COLOR_NAMES.map((name) => ({ value: name, label: name }));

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

const styles = stylex.create({
    row: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space['3'],
    },
});

export function Scenario({ selector }: ScenarioProps) {
    const [activeColor, setActiveColor] = useState<ColorNames>('aurora');
    const [isDisabled, setIsDisabled] = useState(false);
    const [isInvalid, setIsInvalid] = useState(false);

    const [sliderVal, setSliderVal] = useState(64);
    const [numberVal, setNumberVal] = useState(42);
    const [colorVal, setColorVal] = useState('#83a598');
    const [checked, setChecked] = useState(true);
    const [radioVal, setRadioVal] = useState('medium');
    const [segmentedVal, setSegmentedVal] = useState('alpha');
    const [selectVal, setSelectVal] = useState('aurora');
    const [textVal, setTextVal] = useState('Gruvbox');
    const [textAreaVal, setTextAreaVal] = useState('Multiline notes for testing.');
    const [fileName, setFileName] = useState<string | null>(null);

    return (
        <ScenarioShell
            title="Components"
            selector={selector}
            controls={
                <ControlSection title="Global State">
                    <Select
                        label="Tint"
                        options={COLOR_OPTIONS}
                        value={activeColor}
                        onValueChange={(v) => {
                            if (isColorName(v)) {
                                setActiveColor(v);
                            }
                        }}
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
            <Stack gap="6">
                <SectionHeading title="Components" />

                <Card color={activeColor} background="soft" border="subtle">
                    <Stack gap="4">
                        <Text>Buttons &amp; Status</Text>
                        <div {...stylex.props(styles.row)}>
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
                        </div>
                        <div {...stylex.props(styles.row)}>
                            <Led color={activeColor} />
                            <Badge color={activeColor}>{activeColor}</Badge>
                            <Readout label="Slider" value={sliderVal} color={activeColor} />
                            <Readout label="File" value={fileName ?? 'none'} color={activeColor} />
                        </div>
                    </Stack>
                </Card>

                <Card color="neutral" background="soft" border="subtle">
                    <Stack gap="4">
                        <Text>Form Controls</Text>
                        <Grid columns="auto-fill" gap="4">
                            <Slider
                                label="Slider"
                                min={0}
                                max={100}
                                value={sliderVal}
                                onValueChange={setSliderVal}
                                disabled={isDisabled}
                            />
                            <NumberField
                                label="Number"
                                value={numberVal}
                                onValueChange={setNumberVal}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid number' : undefined}
                            />
                            <ColorField
                                label="Color"
                                value={colorVal}
                                onValueChange={setColorVal}
                                disabled={isDisabled}
                            />
                            <Select
                                label="Select"
                                options={COLOR_OPTIONS}
                                value={selectVal}
                                onValueChange={setSelectVal}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid selection' : undefined}
                            />
                            <TextInput
                                label="Text Input"
                                value={textVal}
                                onValueChange={setTextVal}
                                disabled={isDisabled}
                                invalid={isInvalid}
                                errorMessage={isInvalid ? 'Invalid input' : undefined}
                            />
                            <FileInput
                                label="File Input"
                                disabled={isDisabled}
                                onFile={(file) => setFileName(file.name)}
                            />
                        </Grid>
                        <TextArea
                            label="Text Area"
                            value={textAreaVal}
                            onValueChange={setTextAreaVal}
                            disabled={isDisabled}
                            invalid={isInvalid}
                            errorMessage={isInvalid ? 'Invalid notes' : undefined}
                        />
                        <div {...stylex.props(styles.row)}>
                            <Checkbox
                                label="Checkbox"
                                checked={checked}
                                onCheckedChange={setChecked}
                                disabled={isDisabled}
                            />
                        </div>
                        <RadioGroup
                            label="Radio Group"
                            name="components-radio"
                            options={RADIO_OPTIONS}
                            value={radioVal}
                            onValueChange={setRadioVal}
                            disabled={isDisabled}
                        />
                        <Segmented
                            label="Segmented"
                            options={SEGMENTED_OPTIONS}
                            value={segmentedVal}
                            onValueChange={setSegmentedVal}
                            disabled={isDisabled}
                        />
                    </Stack>
                </Card>
            </Stack>
        </ScenarioShell>
    );
}
