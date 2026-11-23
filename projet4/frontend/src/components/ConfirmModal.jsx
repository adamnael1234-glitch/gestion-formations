import { Modal, Button } from 'react-bootstrap'
import { texte } from '../i18n/textes'

export default function ConfirmModal({ show, onHide, onConfirm, titre, message, danger = true }) {
  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>{titre || texte('common.confirmer')}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{message}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>{texte('common.annuler')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{texte('common.confirmer')}</Button>
      </Modal.Footer>
    </Modal>
  )
}
