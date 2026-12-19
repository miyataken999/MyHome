<?php
			$optionsArray = array(
	'pdf' => array(
		'pdfView' => false 
	),
	'fields' => array(
		'gridFields' => array( 
			'Category',
			'Subcategory',
			'Title',
			'Posted',
			'FullDescription',
			'news_image' 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			'Category' => array( 
				'integrated_edit_field' 
			),
			'Subcategory' => array( 
				'integrated_edit_field1' 
			),
			'Title' => array( 
				'integrated_edit_field2' 
			),
			'Posted' => array( 
				'integrated_edit_field3' 
			),
			'FullDescription' => array( 
				'integrated_edit_field4' 
			),
			'news_image' => array( 
				'integrated_edit_field5' 
			) 
		) 
	),
	'pageLinks' => array(
		'edit' => false,
		'add' => false,
		'view' => false,
		'print' => false 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'above-grid' => array( 
					 
				),
				'below-grid' => array( 
					'view_back_list',
					'view_close',
					'hamburger' 
				),
				'supertop' => array( 
					'menu',
					'loginform_login',
					'username_button' 
				),
				'top' => array( 
					'logo',
					'breadcrumb' 
				),
				'grid' => array( 
					'integrated_edit_field5',
					'integrated_edit_field4',
					'integrated_edit_field2',
					'integrated_edit_field',
					'integrated_edit_field1',
					'integrated_edit_field3',
					'snippet' 
				) 
			),
			'formXtTags' => array(
				'above-grid' => array( 
					 
				) 
			),
			'itemForms' => array(
				'view_back_list' => 'below-grid',
				'view_close' => 'below-grid',
				'hamburger' => 'below-grid',
				'menu' => 'supertop',
				'loginform_login' => 'supertop',
				'username_button' => 'supertop',
				'logo' => 'top',
				'breadcrumb' => 'top',
				'integrated_edit_field5' => 'grid',
				'integrated_edit_field4' => 'grid',
				'integrated_edit_field2' => 'grid',
				'integrated_edit_field' => 'grid',
				'integrated_edit_field1' => 'grid',
				'integrated_edit_field3' => 'grid',
				'snippet' => 'grid' 
			),
			'itemLocations' => array(
				'integrated_edit_field5' => array(
					'location' => 'grid',
					'cellId' => 'c10' 
				),
				'integrated_edit_field4' => array(
					'location' => 'grid',
					'cellId' => 'c10' 
				),
				'integrated_edit_field2' => array(
					'location' => 'grid',
					'cellId' => 'c' 
				),
				'integrated_edit_field' => array(
					'location' => 'grid',
					'cellId' => 'c1' 
				),
				'integrated_edit_field1' => array(
					'location' => 'grid',
					'cellId' => 'c1' 
				),
				'integrated_edit_field3' => array(
					'location' => 'grid',
					'cellId' => 'c1' 
				),
				'snippet' => array(
					'location' => 'grid',
					'cellId' => 'c2' 
				) 
			),
			'itemVisiblity' => array(
				'menu' => 3,
				'username_button' => 3,
				'loginform_login' => 3 
			) 
		),
		'itemsByType' => array(
			'view_back_list' => array( 
				'view_back_list' 
			),
			'view_close' => array( 
				'view_close' 
			),
			'hamburger' => array( 
				'hamburger' 
			),
			'edit_field' => array( 
				'integrated_edit_field',
				'integrated_edit_field1',
				'integrated_edit_field2',
				'integrated_edit_field3',
				'integrated_edit_field4',
				'integrated_edit_field5' 
			),
			'snippet' => array( 
				'snippet' 
			),
			'logo' => array( 
				'logo' 
			),
			'menu' => array( 
				'menu' 
			),
			'username_button' => array( 
				'username_button' 
			),
			'loginform_login' => array( 
				'loginform_login' 
			),
			'userinfo_link' => array( 
				'userinfo_link' 
			),
			'logout_link' => array( 
				'logout_link' 
			),
			'breadcrumb' => array( 
				'breadcrumb' 
			) 
		),
		'cellMaps' => array(
			'grid' => array(
				'cells' => array(
					'c' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							0 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							'integrated_edit_field2' 
						),
						'fixedAtServer' => true,
						'fixedAtClient' => false 
					),
					'c1' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							1 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							'integrated_edit_field',
							'integrated_edit_field1',
							'integrated_edit_field3' 
						),
						'fixedAtServer' => true,
						'fixedAtClient' => false 
					),
					'c2' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							2 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							'snippet' 
						),
						'fixedAtServer' => true,
						'fixedAtClient' => false 
					),
					'c10' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							3 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							'integrated_edit_field5',
							'integrated_edit_field4' 
						),
						'fixedAtServer' => true,
						'fixedAtClient' => false 
					) 
				),
				'width' => 1,
				'height' => 4 
			) 
		) 
	),
	'loginForm' => array(
		'loginForm' => 0 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			378836 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			array(
				'id' => 'main',
				'horizontal' => true 
			) 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'misc' => array(
		'type' => 'view',
		'breadcrumb' => true,
		'nextPrev' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'view',
	'type' => 'view',
	'layoutId' => 'topbar',
	'disabled' => 0,
	'default' => 0,
	'forms' => array(
		'above-grid' => array(
			'modelId' => 'view-above-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1',
							'colspan' => 2 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'below-grid' => array(
			'modelId' => 'view-below-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						),
						array(
							'cell' => 'c2' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'view_back_list',
						'view_close' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				),
				'c2' => array(
					'model' => 'c2',
					'items' => array( 
						'hamburger' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'supertop' => array(
			'modelId' => 'topbar-edit',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1',
							'colspan' => 1 
						),
						array(
							'cell' => 'c3' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'menu' 
					) 
				),
				'c3' => array(
					'model' => 'c3',
					'items' => array( 
						'loginform_login',
						'username_button' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'top' => array(
			'modelId' => 'view-header',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c' 
						) 
					) 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'logo' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				),
				'c' => array(
					'model' => 'c1',
					'items' => array( 
						'breadcrumb' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'simple-edit',
			'grid' => array( 
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c' 
						) 
					) 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					) 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c2' 
						) 
					) 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c10',
							'rowspan' => 1,
							'colspan' => 1 
						) 
					) 
				) 
			),
			'cells' => array(
				'c10' => array(
					'model' => 'c3',
					'items' => array( 
						'integrated_edit_field5',
						'integrated_edit_field4' 
					),
					'align' => 'left',
					'customCSS' => '@media (max-width: 768px) {
    :host {
        width:100%;
    }
}
' 
				),
				'c' => array(
					'model' => 'c3',
					'items' => array( 
						'integrated_edit_field2' 
					) 
				),
				'c1' => array(
					'model' => 'c3',
					'items' => array( 
						'integrated_edit_field',
						'integrated_edit_field1',
						'integrated_edit_field3' 
					),
					'customCSS' => '/* Put  your custom CSS code here */

:host .clearfix{
  padding-top:10px;
  padding-bottom:10px;
  flex-direction: row;
  align-items: center;
  
}
/*:host .clearfix .r-view-field{
    flex:auto;
}*/
' 
				),
				'c2' => array(
					'model' => 'c3',
					'items' => array( 
						'snippet' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'columnCount' => 1,
			'inlineLabels' => false,
			'separateLabels' => false 
		) 
	),
	'items' => array(
		'view_back_list' => array(
			'type' => 'view_back_list' 
		),
		'view_close' => array(
			'type' => 'view_close' 
		),
		'hamburger' => array(
			'type' => 'hamburger',
			'items' => array( 
				 
			) 
		),
		'integrated_edit_field' => array(
			'field' => 'Category',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true,
			'bold' => true,
			'font-size' => '18px' 
		),
		'integrated_edit_field1' => array(
			'field' => 'Subcategory',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true,
			'font-size' => '17px' 
		),
		'integrated_edit_field2' => array(
			'field' => 'Title',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true,
			'font-size' => '22px',
			'bold' => true 
		),
		'snippet' => array(
			'eventId' => 'tell_about',
			'label' => array(
				'text' => 'tell_about',
				'type' => 0 
			),
			'type' => 'snippet',
			'eventGid' => 378836 
		),
		'integrated_edit_field3' => array(
			'field' => 'Posted',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true,
			'italic' => true 
		),
		'integrated_edit_field4' => array(
			'field' => 'FullDescription',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true 
		),
		'integrated_edit_field5' => array(
			'field' => 'news_image',
			'type' => 'edit_field',
			'orientation' => 0,
			'joined' => false,
			'separated' => true 
		),
		'logo' => array(
			'type' => 'logo' 
		),
		'menu' => array(
			'type' => 'menu' 
		),
		'username_button' => array(
			'type' => 'username_button',
			'items' => array( 
				'userinfo_link',
				'logout_link' 
			) 
		),
		'loginform_login' => array(
			'type' => 'loginform_login' 
		),
		'userinfo_link' => array(
			'type' => 'userinfo_link' 
		),
		'logout_link' => array(
			'type' => 'logout_link' 
		),
		'breadcrumb' => array(
			'type' => 'breadcrumb' 
		) 
	),
	'version' => 11,
	'menuWidth' => 'compact',
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>