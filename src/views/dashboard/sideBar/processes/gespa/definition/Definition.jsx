import React, { lazy, Suspense } from 'react';
import GlobalModal from '../../../../../../components/Modal/GlobalModal';
import { IconDefinition } from '../../../gespa/processgespa/IconsProcessGespa';

const DefinitionForm = lazy(() => import('./DefinitionForm'));

const Definition = ({ onClose }) => (
  <GlobalModal isOpen onClose={onClose} title="Definir cuenta" icon={IconDefinition} size="lg" bodyLayout="fill" modalClassName="modal-compacto">
    <Suspense fallback={<div className="text-sm text-muted-foreground">Cargando proceso...</div>}>
      <DefinitionForm />
    </Suspense>
  </GlobalModal>
);

export default Definition;
