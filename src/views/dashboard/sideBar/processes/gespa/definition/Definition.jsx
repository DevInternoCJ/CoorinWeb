import React from 'react';
import GlobalModal from '../../../../../../components/Modal/GlobalModal';
import { IconDefinition } from '../../../gespa/processgespa/IconsProcessGespa';
import DefinitionForm from './DefinitionForm';

const Definition = ({ onClose }) => (
  <GlobalModal isOpen onClose={onClose} title="Definir cuenta" icon={IconDefinition} size="md">
    <DefinitionForm />
  </GlobalModal>
);

export default Definition;
