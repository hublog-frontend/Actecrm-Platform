import React from "react";
import { Modal, Button } from "antd";
import { MdDelete } from "react-icons/md";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import "./commonstyles.css";
import CommonSpinner from "./CommonSpinner";

export default function CommonDeleteModal({
  title,
  open,
  content,
  onCancel,
  onClick,
  loading,
  itemName,
  warningText,
  confirmText = "Yes",
  cancelText = "No",
}) {
  return (
    <div>
      <Modal
        open={open}
        onCancel={onCancel}
        footer={false}
        closable={false}
        centered
        width={365}
        className="common_deletemodal_root"
      >
        <div className="common_deletemodal_accent" />

        <button
          type="button"
          className="common_deletemodal_closebtn"
          onClick={onCancel}
          aria-label="Close"
        >
          <FiX size={15} />
        </button>

        <div className="common_deletemodalContainer">
          <div className="common_deletemodal_iconContainer">
            <MdDelete size={20} color="#e11d48" />
          </div>

          <p className="common_deletemodal_confirmdeletetext">
            {title ? title : "Confirm Delete"}
          </p>

          {itemName && (
            <div className="common_deletemodal_itemchip">{itemName}</div>
          )}

          <p className="common_deletemodal_text">{content}</p>

          {warningText && (
            <div className="common_deletemodal_warningbox">
              <FiAlertTriangle
                size={15}
                style={{ flexShrink: 0, marginTop: 1 }}
              />
              <span>{warningText}</span>
            </div>
          )}
        </div>

        <div className="common_deletemodal_footerContainer">
          <Button
            className="common_deletemodal_cancelbutton"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelText}
          </Button>
          {loading ? (
            <Button
              className="common_deletemodal_loading_deletebutton"
              type="primary"
            >
              <CommonSpinner />
            </Button>
          ) : (
            <Button
              className="common_deletemodal_deletebutton"
              onClick={onClick}
              type="primary"
              icon={<MdDelete size={16} />}
            >
              {confirmText}
            </Button>
          )}
        </div>
      </Modal>
    </div>
  );
}
